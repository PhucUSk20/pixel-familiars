package com.phucusk20.spark;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import androidx.annotation.RequiresApi;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;
import org.json.JSONObject;

/** Watches the Mac while Spark is in the background, and rings when a task is done. It never runs while the game is open. */
@RequiresApi(Build.VERSION_CODES.O)
public class Watch extends Service {
    private static final String QUIET = "spark-watch";
    private static final String BELL = "spark-bell";
    private static final String STOP = "com.phucusk20.spark.STOP";
    private static final int STEADY = 1;
    private static final int NEWS = 2;
    private static final int LOST = 4;
    private static final long NEAR = 5000;
    private static final long FAR = 30000;
    /** Without a Mac for this long there is nothing to wait for. */
    private static final long GIVE_UP = 20 * 60000L;
    private volatile Thread worker;
    /** When the watch last looked around, or 0 while nobody watches. */
    private static volatile long beat;

    static SharedPreferences choices(Context context) {
        return context.getSharedPreferences("spark-watch", Context.MODE_PRIVATE);
    }

    static boolean allowed(Context context) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
            || ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    /** Called while the game leaves the screen, when Android still lets it start a service. */
    static void begin(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !choices(context).getBoolean("on", false) || !allowed(context) || !new Vault(context).knows()) return;
        try {
            ContextCompat.startForegroundService(context, new Intent(context, Watch.class));
        } catch (IllegalStateException refused) {
            // Android does not allow it now. The game still tells everything when it opens.
        }
    }

    static void end(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        long last = beat;
        // Some phones freeze an app in the background, whatever Android allows. Then the user should know.
        if (last > 0) choices(context).edit().putBoolean("frozen", SystemClock.elapsedRealtime() - last > FAR + 20000).apply();
        context.stopService(new Intent(context, Watch.class));
        context.getSystemService(NotificationManager.class).cancel(NEWS);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void channels() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        NotificationChannel quiet = new NotificationChannel(QUIET, "Đang canh Claude và Codex", NotificationManager.IMPORTANCE_LOW);
        quiet.setShowBadge(false);
        NotificationChannel bell = new NotificationChannel(BELL, "Chuông báo xong task", NotificationManager.IMPORTANCE_HIGH);
        bell.setSound(Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.bell),
            new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        bell.enableVibration(true);
        manager.createNotificationChannel(quiet);
        manager.createNotificationChannel(bell);
    }

    private PendingIntent game() {
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification steady(String text) {
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, Watch.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, QUIET).setSmallIcon(R.drawable.ic_bell).setContentTitle("Spark").setContentText(text)
            .setOngoing(true).setSilent(true).setContentIntent(game()).addAction(0, "Dừng", stop).build();
    }

    private void tell(int id, Notification notification) {
        if (allowed(this)) getSystemService(NotificationManager.class).notify(id, notification);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int id) {
        channels();
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE : 0;
        ServiceCompat.startForeground(this, STEADY, steady("Đang canh Claude và Codex"), type);
        if (intent != null && STOP.equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (worker == null) {
            worker = new Thread(this::watch, "spark-watch");
            worker.start();
        }
        return START_NOT_STICKY;
    }

    private void watch() {
        PowerManager.WakeLock awake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "spark:watch");
        WifiManager.WifiLock wifi = ((WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE))
            .createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "spark:watch");
        awake.setReferenceCounted(false);
        wifi.setReferenceCounted(false);
        try {
            Mac mac = new Mac(new Vault(this).load());
            News news = new News(choices(this).getLong("finished", -1));
            int failures = 0;
            long seen = System.currentTimeMillis();
            String shown = "";
            wifi.acquire();
            while (worker == Thread.currentThread()) {
                beat = SystemClock.elapsedRealtime();
                // A little longer than one round, so it never outlives the service.
                awake.acquire(FAR + 15000);
                String state;
                try {
                    JSONObject work = mac.work();
                    failures = 0;
                    seen = System.currentTimeMillis();
                    state = work == null ? "Hãy cập nhật Spark trong VS Code để nhận chuông"
                        : work.optBoolean("busy") ? "AI đang làm việc" : "Đang canh Claude và Codex";
                    if (work != null) announce(news, work);
                } catch (InterruptedException stop) {
                    throw stop;
                } catch (Exception away) {
                    failures++;
                    state = failures < LOST ? shown : "Đang tìm Mac…";
                    if (failures > 1 && mac.find(Lan.broadcasts(), 1400)) failures = Math.min(failures, LOST - 1);
                }
                if (worker != Thread.currentThread()) return;
                if (System.currentTimeMillis() - seen > GIVE_UP) break;
                if (!state.equals(shown) && !state.isEmpty()) tell(STEADY, steady(shown = state));
                Thread.sleep(failures < LOST ? NEAR : FAR);
            }
        } catch (InterruptedException stopped) {
            // The game is open again.
        } catch (Exception unpaired) {
            // There is no Mac to watch.
        } finally {
            if (wifi.isHeld()) wifi.release();
            if (awake.isHeld()) awake.release();
            if (worker == Thread.currentThread()) stopSelf();
        }
    }

    private void announce(News news, JSONObject work) {
        SharedPreferences choices = choices(this);
        StringBuilder text = new StringBuilder();
        for (News.Item item : news.hear(work)) {
            if (!choices.getBoolean("done".equals(item.kind) ? "done" : "asks", true)) continue;
            if (text.length() > 0) text.append('\n');
            text.append(item.text);
        }
        choices.edit().putLong("finished", work.optLong("finished")).apply();
        if (text.length() == 0) return;
        tell(NEWS, new NotificationCompat.Builder(this, BELL).setSmallIcon(R.drawable.ic_bell).setContentTitle(text.toString().split("\n")[0])
            .setContentText(text.indexOf("\n") < 0 ? "Chạm để mở Spark" : text.substring(text.indexOf("\n") + 1))
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text.indexOf("\n") < 0 ? "Chạm để mở Spark" : text.substring(text.indexOf("\n") + 1)))
            .setPriority(NotificationCompat.PRIORITY_HIGH).setCategory(NotificationCompat.CATEGORY_STATUS)
            .setAutoCancel(true).setContentIntent(game()).build());
    }

    @Override
    public void onDestroy() {
        Thread running = worker;
        worker = null;
        beat = 0;
        if (running != null) running.interrupt();
        super.onDestroy();
    }
}
