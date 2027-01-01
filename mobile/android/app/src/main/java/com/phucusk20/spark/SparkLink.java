package com.phucusk20.spark;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.IOException;
import java.net.InetAddress;

@CapacitorPlugin(name = "SparkLink", permissions = @Permission(alias = "notices", strings = Manifest.permission.POST_NOTIFICATIONS))
public class SparkLink extends Plugin {
    private static final int SEARCH = 1400;

    private interface Job {
        JSObject run() throws Exception;
    }

    private void run(PluginCall call, String failure, Job job) {
        execute(() -> {
            try {
                call.resolve(job.run());
            } catch (Exception error) {
                call.reject(failure);
            }
        });
    }

    private static boolean valid(int port, String frame) {
        return port > 0 && port <= 65535 && frame.matches("[A-Za-z0-9+/=]{1,512}");
    }

    @PluginMethod
    public void exchange(PluginCall call) {
        String host = call.getString("host", "");
        int port = call.getInt("port", 0);
        String frame = call.getString("frame", "");
        if (!host.matches("[0-9.]{7,15}") || !valid(port, frame)) {
            call.reject("Invalid request");
            return;
        }
        run(call, "Connection failed", () -> {
            InetAddress address = InetAddress.getByName(host);
            if (!address.isSiteLocalAddress()) throw new IOException();
            return new JSObject().put("frame", Lan.exchange(address, port, frame));
        });
    }

    /** Asks the local network who can read this frame. */
    @PluginMethod
    public void find(PluginCall call) {
        int port = call.getInt("port", 0);
        String frame = call.getString("frame", "");
        if (!valid(port, frame)) {
            call.reject("Invalid request");
            return;
        }
        run(call, "Search failed", () -> {
            JSArray replies = new JSArray();
            for (Lan.Reply reply : Lan.find(Lan.broadcasts(), port, frame, SEARCH)) {
                replies.put(new JSObject().put("host", reply.host).put("frame", reply.frame));
            }
            return new JSObject().put("replies", replies);
        });
    }

    @PluginMethod
    public void save(PluginCall call) {
        String value = call.getString("value", "");
        if (value.isEmpty() || value.length() > 512) {
            call.reject("Invalid value");
            return;
        }
        run(call, "Not saved", () -> {
            new Vault(getContext()).save(value);
            return new JSObject();
        });
    }

    @PluginMethod
    public void load(PluginCall call) {
        run(call, "Not available", () -> {
            JSObject result = new JSObject();
            String value = new Vault(getContext()).load();
            if (value != null) result.put("value", value);
            return result;
        });
    }

    @PluginMethod
    public void forget(PluginCall call) {
        run(call, "Not removed", () -> {
            new Vault(getContext()).forget();
            return new JSObject();
        });
    }

    /** Keeps the choice. The watch itself starts when the game leaves the screen. */
    @PluginMethod
    public void watch(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        if (on && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !Watch.allowed(getContext())) {
            requestPermissionForAlias("notices", call, "answered");
            return;
        }
        choose(call, on);
    }

    @PermissionCallback
    private void answered(PluginCall call) {
        choose(call, Watch.allowed(getContext()));
    }

    private void choose(PluginCall call, boolean on) {
        boolean possible = on && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O;
        Watch.choices(getContext()).edit().putBoolean("on", possible).apply();
        call.resolve(new JSObject().put("on", possible));
    }

    /** Says once that the phone has frozen the watch. */
    @PluginMethod
    public void frozen(PluginCall call) {
        boolean frozen = Watch.choices(getContext()).getBoolean("frozen", false);
        if (frozen) Watch.choices(getContext()).edit().remove("frozen").apply();
        call.resolve(new JSObject().put("frozen", frozen));
    }

    /** Opens the page on which the user lets Spark run in the background. */
    @PluginMethod
    public void unfreeze(PluginCall call) {
        Uri app = Uri.parse("package:" + getContext().getPackageName());
        Intent[] pages = {
            // Xiaomi has its own page, and freezes an app that is not free there.
            new Intent("android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS", app)
                .setClassName("com.miui.securitycenter", "com.miui.powercenter.legacypowerrank.PowerDetailActivity"),
            new Intent("android.settings.VIEW_ADVANCED_POWER_USAGE_DETAIL", app),
            new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app),
        };
        for (Intent page : pages) {
            try {
                getActivity().startActivity(page);
                call.resolve();
                return;
            } catch (ActivityNotFoundException | SecurityException other) {
                // This phone has another page for it.
            }
        }
        call.reject("No page");
    }

    @PluginMethod
    public void heard(PluginCall call) {
        Watch.choices(getContext()).edit()
            .putLong("finished", call.getInt("finished", 0))
            .putBoolean("done", Boolean.TRUE.equals(call.getBoolean("done", true)))
            .putBoolean("asks", Boolean.TRUE.equals(call.getBoolean("asks", true)))
            .apply();
        call.resolve();
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        Watch.begin(getContext());
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        Watch.end(getContext());
    }
}
