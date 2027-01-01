package com.phucusk20.spark;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;
import org.junit.Test;

public class LanTest {
    private final InetAddress here = InetAddress.getLoopbackAddress();

    private interface Job {
        void run() throws Exception;
    }

    private static void start(Job job) {
        Thread thread = new Thread(() -> {
            try {
                job.run();
            } catch (Exception ignored) {
                // The test closed the socket.
            }
        });
        thread.setDaemon(true);
        thread.start();
    }

    private static void answer(ServerSocket server, String text) throws IOException {
        try (Socket socket = server.accept()) {
            while (socket.getInputStream().read() != '\n') { /* Reads the request. */ }
            socket.getOutputStream().write(text.getBytes(StandardCharsets.US_ASCII));
        }
    }

    @Test
    public void readsOneFrame() throws Exception {
        try (ServerSocket server = new ServerSocket(0, 1, here)) {
            start(() -> {
                answer(server, "b".repeat(6000) + "\n");
                answer(server, "cut off");
            });
            assertEquals(6000, Lan.exchange(here, server.getLocalPort(), "a").length());
            assertThrows(IOException.class, () -> Lan.exchange(here, server.getLocalPort(), "a"));
        }
    }

    @Test
    public void asksAgainWhenTheFirstSearchIsLost() throws Exception {
        try (DatagramSocket mac = new DatagramSocket(0, here)) {
            start(() -> {
                DatagramPacket packet = new DatagramPacket(new byte[512], 512);
                mac.receive(packet);
                mac.receive(packet);
                byte[] reply = "reply".getBytes(StandardCharsets.US_ASCII);
                mac.send(new DatagramPacket(reply, reply.length, packet.getSocketAddress()));
            });
            List<Lan.Reply> found = Lan.find(Collections.singletonList(here), mac.getLocalPort(), "a", 600);
            assertEquals(1, found.size());
            assertEquals("127.0.0.1", found.get(0).host);
            assertEquals("reply", found.get(0).frame);
        }
    }

    @Test
    public void aSilentNetworkEndsTheSearch() throws Exception {
        try (DatagramSocket silent = new DatagramSocket(0, here)) {
            long start = System.nanoTime();
            assertTrue(Lan.find(Collections.singletonList(here), silent.getLocalPort(), "a", 300).isEmpty());
            assertTrue(System.nanoTime() - start < 2_000_000_000L);
        }
    }
}
