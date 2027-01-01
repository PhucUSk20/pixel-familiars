package com.phucusk20.spark;

import android.os.Build;
import androidx.annotation.RequiresApi;
import java.io.IOException;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONException;
import org.json.JSONObject;

/** Asks the paired Mac how the AI sessions are doing, in the same sealed frames as the game. See phone-wire.ts. */
@RequiresApi(Build.VERSION_CODES.O)
final class Mac {
    private static final Pattern CODE = Pattern.compile("spark://([0-9.]{7,15}):(\\d{1,5})/([A-Za-z0-9+/]{43}=)");
    private static final String USAGE = "spark-usage-v1";
    private static final String FIND = "spark-find-v1";
    private final SecureRandom random = new SecureRandom();
    private final SecretKeySpec key;
    private String host;
    private int port;
    private long sequence;

    Mac(String code) throws IOException {
        Matcher match = CODE.matcher(code == null ? "" : code);
        if (!match.matches()) throw new IOException("No Mac");
        host = match.group(1);
        port = Integer.parseInt(match.group(2));
        key = new SecretKeySpec(Base64.getDecoder().decode(match.group(3)), "AES");
    }

    String seal(JSONObject value, String context) throws GeneralSecurityException {
        byte[] iv = new byte[12];
        random.nextBytes(iv);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(128, iv));
        cipher.updateAAD(context.getBytes(StandardCharsets.UTF_8));
        byte[] data = cipher.doFinal(value.toString().getBytes(StandardCharsets.UTF_8));
        byte[] frame = Arrays.copyOf(iv, iv.length + data.length);
        System.arraycopy(data, 0, frame, iv.length, data.length);
        return Base64.getEncoder().encodeToString(frame);
    }

    JSONObject open(String frame, String context) throws GeneralSecurityException, JSONException {
        byte[] data = Base64.getDecoder().decode(frame);
        if (data.length < 28) throw new GeneralSecurityException("Short frame");
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, data, 0, 12));
        cipher.updateAAD(context.getBytes(StandardCharsets.UTF_8));
        return new JSONObject(new String(cipher.doFinal(data, 12, data.length - 12), StandardCharsets.UTF_8));
    }

    /** What the Mac knows about the work, or null when its Spark is too old to tell. */
    JSONObject work() throws Exception {
        sequence = Math.max(sequence + 1, System.currentTimeMillis());
        InetAddress address = InetAddress.getByName(host);
        if (!address.isSiteLocalAddress() && !address.isLoopbackAddress()) throw new IOException("Not a local address");
        String request = seal(new JSONObject().put("seq", sequence).put("work", true), USAGE);
        return open(Lan.exchange(address, port, request), request).optJSONObject("work");
    }

    /** Looks for the Mac at another address. Only the one that holds the key can answer. */
    boolean find(List<InetAddress> targets, int wait) throws Exception {
        String request = seal(new JSONObject().put("find", true), FIND);
        for (Lan.Reply reply : Lan.find(targets, port, request, wait)) {
            try {
                int answer = open(reply.frame, request).getInt("port");
                if (answer < 1 || answer > 65535) continue;
                host = reply.host;
                port = answer;
                return true;
            } catch (GeneralSecurityException | JSONException | IllegalArgumentException other) {
                // Another device answered.
            }
        }
        return false;
    }
}
