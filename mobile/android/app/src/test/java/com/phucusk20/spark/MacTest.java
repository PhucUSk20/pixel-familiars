package com.phucusk20.spark;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;
import static org.junit.Assume.assumeNotNull;

import java.io.IOException;
import java.net.InetAddress;
import java.security.GeneralSecurityException;
import java.util.Collections;
import org.json.JSONObject;
import org.junit.Test;

public class MacTest {
    private static final String KEY = "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=";

    @Test
    public void bindsAnAnswerToItsQuestion() throws Exception {
        Mac mac = new Mac("spark://192.168.1.2:4000/" + KEY);
        String frame = mac.seal(new JSONObject().put("port", 7), "question");
        assertNotEquals(frame, mac.seal(new JSONObject().put("port", 7), "question"));
        assertEquals(7, mac.open(frame, "question").getInt("port"));
        assertThrows(GeneralSecurityException.class, () -> mac.open(frame, "another"));
        assertThrows(IOException.class, () -> new Mac(null));
        assertThrows(IOException.class, () -> new Mac("http://192.168.1.2"));
    }

    @Test
    public void neverAsksAnAddressOutsideTheHome() throws Exception {
        assertThrows(IOException.class, () -> new Mac("spark://8.8.8.8:4000/" + KEY).work());
    }

    /** Talks to the real server of the extension when watch-server.ts gives its code. */
    @Test
    public void readsTheWorkFromTheExtension() throws Exception {
        String code = System.getenv("SPARK_TEST_CODE");
        assumeNotNull(code);
        Mac mac = new Mac(code);
        JSONObject work = mac.work();
        assertEquals(5, work.getInt("finished"));
        assertTrue(work.getBoolean("rung"));
        assertEquals("claude", work.getJSONArray("sessions").getJSONObject(0).getString("kind"));
        assertEquals(5, mac.work().getInt("finished"));
        assertTrue(mac.find(Collections.singletonList(InetAddress.getLoopbackAddress()), 800));
        assertEquals(5, mac.work().getInt("finished"));
        assertFalse(new Mac("spark://127.0.0.1:" + code.split("[:/]")[4] + "/" + KEY).find(Collections.singletonList(InetAddress.getLoopbackAddress()), 400));
    }
}
