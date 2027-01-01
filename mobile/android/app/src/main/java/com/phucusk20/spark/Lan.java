package com.phucusk20.spark;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/** Carries sealed frames over the local network. It cannot read them. */
final class Lan {
    static final int FRAME = 16384;
    private static final int REPLIES = 8;

    static final class Reply {
        final String host;
        final String frame;

        Reply(String host, String frame) {
            this.host = host;
            this.frame = frame;
        }
    }

    private Lan() {}

    static String exchange(InetAddress address, int port, String frame) throws IOException {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(address, port), 3000);
            socket.setSoTimeout(3000);
            socket.getOutputStream().write((frame + "\n").getBytes(StandardCharsets.US_ASCII));
            InputStream input = new BufferedInputStream(socket.getInputStream());
            StringBuilder result = new StringBuilder();
            while (result.length() < FRAME) {
                int value = input.read();
                if (value < 0) break;
                if (value == '\n') return result.toString();
                result.append((char) value);
            }
            throw new IOException("No complete frame");
        }
    }

    /** The broadcast address of every private network this device is on. */
    static List<InetAddress> broadcasts() throws IOException {
        Set<InetAddress> found = new LinkedHashSet<>();
        for (NetworkInterface network : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!network.isUp() || network.isLoopback()) continue;
            for (InterfaceAddress item : network.getInterfaceAddresses()) {
                if (item.getBroadcast() != null && item.getAddress().isSiteLocalAddress()) found.add(item.getBroadcast());
            }
        }
        return new ArrayList<>(found);
    }

    /** Sends the frame twice, because Wi-Fi may drop a broadcast, and collects the replies. */
    static List<Reply> find(List<InetAddress> targets, int port, String frame, int wait) throws IOException {
        List<Reply> replies = new ArrayList<>();
        Set<String> hosts = new LinkedHashSet<>();
        byte[] data = frame.getBytes(StandardCharsets.US_ASCII);
        try (DatagramSocket socket = new DatagramSocket()) {
            socket.setBroadcast(true);
            long start = System.nanoTime();
            for (int round = 0; round < 2 && replies.isEmpty(); round++) {
                for (InetAddress target : targets) {
                    try {
                        socket.send(new DatagramPacket(data, data.length, target, port));
                    } catch (IOException ignored) {
                        // One network may be down while another works.
                    }
                }
                long end = start + (round + 1) * wait * 500_000L;
                while (replies.size() < REPLIES) {
                    long left = (end - System.nanoTime()) / 1_000_000L;
                    if (left <= 0) break;
                    DatagramPacket packet = new DatagramPacket(new byte[1024], 1024);
                    socket.setSoTimeout((int) left);
                    try {
                        socket.receive(packet);
                    } catch (SocketTimeoutException done) {
                        break;
                    }
                    String host = packet.getAddress().getHostAddress();
                    if (hosts.add(host)) {
                        replies.add(new Reply(host, new String(packet.getData(), 0, packet.getLength(), StandardCharsets.US_ASCII)));
                    }
                }
            }
        }
        return replies;
    }
}
