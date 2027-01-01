package com.phucusk20.spark;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/** Tells what has happened between two looks at the Mac. The same rules as news.ts. */
final class News {
    static final class Item {
        /** "done", "approval" or "failed". */
        final String kind;
        final String text;

        Item(String kind, String text) {
            this.kind = kind;
            this.text = text;
        }
    }

    private long finished;
    private Map<String, JSONObject> rows = new HashMap<>();
    private boolean first = true;

    /** `finished`: the tasks that the game has announced already, or -1. */
    News(long finished) {
        this.finished = finished;
    }

    private static String id(JSONObject row) {
        String key = row.optString("key");
        return key.isEmpty() ? row.optString("kind") + row.optInt("number") : key;
    }

    private static String name(JSONObject row) {
        return ("claude".equals(row.optString("kind")) ? "Claude " : "Codex ") + row.optInt("number");
    }

    private static void add(List<Item> out, String kind, List<String> who, String text) {
        if (!who.isEmpty()) out.add(new Item(kind, String.join(", ", who) + text));
    }

    List<Item> hear(JSONObject work) {
        List<Item> out = new ArrayList<>();
        Map<String, JSONObject> now = new HashMap<>();
        List<String> done = new ArrayList<>(), waiting = new ArrayList<>(), failed = new ArrayList<>();
        JSONArray list = work.optJSONArray("sessions");
        for (int i = 0; list != null && i < list.length(); i++) {
            JSONObject row = list.optJSONObject(i);
            if (row == null) continue;
            now.put(id(row), row);
            JSONObject before = rows.get(id(row));
            String state = row.optString("state");
            if ("completed".equals(state) && (first || row.optInt("pulse") > (before == null ? 0 : before.optInt("pulse")))) done.add(name(row));
            if (first || before != null && state.equals(before.optString("state"))) continue;
            if ("approval".equals(state)) waiting.add(name(row));
            if ("failed".equals(state)) failed.add(name(row));
        }
        long count = work.optLong("finished");
        // At the first look nobody can tell which of several sessions it was.
        // Later a count that grew is news, even when the phone slept through the moment.
        if (finished >= 0 && count > finished && (!first || work.optBoolean("rung"))) {
            if (done.isEmpty() || first && done.size() > 1) out.add(new Item("done", "AI đã xong task"));
            else add(out, "done", done, " đã xong task");
        }
        add(out, "approval", waiting, " đang chờ bạn duyệt");
        add(out, "failed", failed, " gặp lỗi");
        finished = count;
        rows = now;
        first = false;
        return out;
    }
}
