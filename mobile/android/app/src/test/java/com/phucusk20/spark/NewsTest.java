package com.phucusk20.spark;

import static org.junit.Assert.assertEquals;

import java.util.stream.Collectors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.junit.Test;

public class NewsTest {
    private static JSONObject row(String kind, int number, String state, int pulse) throws JSONException {
        return new JSONObject().put("kind", kind).put("number", number).put("state", state).put("pulse", pulse).put("key", kind + number);
    }

    private static JSONObject work(int finished, boolean rung, JSONObject... rows) throws JSONException {
        return new JSONObject().put("finished", finished).put("rung", rung).put("sessions", new JSONArray(rows));
    }

    private static String hear(News news, JSONObject work) {
        return news.hear(work).stream().map(item -> item.kind + ":" + item.text).collect(Collectors.joining("|"));
    }

    @Test
    public void tellsWhichSessionIsDoneOnce() throws JSONException {
        News news = new News(3);
        assertEquals("", hear(news, work(3, false, row("claude", 1, "working", 0), row("codex", 2, "working", 0))));
        assertEquals("done:Claude 1 đã xong task", hear(news, work(4, true, row("claude", 1, "completed", 1), row("codex", 2, "working", 0))));
        assertEquals("", hear(news, work(4, true, row("claude", 1, "completed", 1), row("codex", 2, "working", 0))));
        assertEquals("approval:Codex 2 đang chờ bạn duyệt", hear(news, work(4, false, row("claude", 1, "completed", 1), row("codex", 2, "approval", 0))));
        assertEquals("failed:Codex 2 gặp lỗi", hear(news, work(4, false, row("codex", 2, "failed", 0))));
    }

    @Test
    public void tellsNothingOldAtTheFirstLook() throws JSONException {
        assertEquals("", hear(new News(-1), work(9, true, row("claude", 1, "approval", 0))));
        assertEquals("", hear(new News(9), work(9, true)));
        News slept = new News(2);
        hear(slept, work(2, false));
        assertEquals("done:AI đã xong task", hear(slept, work(3, false)));
        // VS Code was restarted and counts from zero.
        assertEquals("", hear(new News(9), work(1, true)));
        // It finished between the game and the watch.
        assertEquals("done:AI đã xong task", hear(new News(8), work(9, true)));
        assertEquals("done:Claude 1 đã xong task", hear(new News(8), work(9, true, row("claude", 1, "completed", 4))));
    }
}
