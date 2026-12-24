package io.github.danielwilkinson03.strata;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * What the home screen widget knows, kept in the app's private storage: its key for the server, and the last answer.
 * Losing any of it is harmless, because the app and the server give it again.
 */
final class WidgetData {

    /** One match, as packages/server/src/widget.ts describes it. */
    record Match(String id, String title, String status, int turn, boolean yourMove, long deadline) {
        /** Stands in for a deadline when nothing is counting down. */
        static final long NONE = 0;
    }

    private static final String KEY = "key";
    private static final String SERVER = "server";
    private static final String ANSWER = "answer";
    private static final String AHEAD = "ahead";

    private final SharedPreferences saved;

    WidgetData(Context context) {
        saved = context.getSharedPreferences("widget", Context.MODE_PRIVATE);
    }

    String key() {
        return saved.getString(KEY, null);
    }

    String server() {
        return saved.getString(SERVER, null);
    }

    void connect(String server, String key) {
        synchronized (WidgetData.class) {
            saved.edit().clear().putString(SERVER, server).putString(KEY, key).commit();
        }
    }

    void disconnect() {
        synchronized (WidgetData.class) {
            saved.edit().clear().commit();
        }
    }

    /** Keeps an answer, unless someone else has signed in on this phone since `key` asked for it. */
    void keep(String key, String answer, long now) throws JSONException {
        long ahead = now - new JSONObject(answer).getLong("at");
        synchronized (WidgetData.class) {
            if (key.equals(key())) saved.edit().putString(ANSWER, answer).putLong(AHEAD, ahead).commit();
        }
    }

    /** The server no longer accepts this key. */
    void refuse(String key) {
        synchronized (WidgetData.class) {
            if (key.equals(key())) disconnect();
        }
    }

    /** The matches with their deadlines by this phone's own clock, or null if the server has not answered yet. */
    List<Match> matches() {
        String answer = saved.getString(ANSWER, null);
        if (answer == null) return null;
        long ahead = saved.getLong(AHEAD, 0);
        try {
            JSONArray all = new JSONObject(answer).getJSONArray("matches");
            List<Match> matches = new ArrayList<>();
            for (int i = 0; i < all.length(); i++) {
                JSONObject m = all.getJSONObject(i);
                long deadline = m.isNull("deadline") ? Match.NONE : m.getLong("deadline") + ahead;
                matches.add(
                    new Match(
                        m.getString("id"),
                        m.getString("title"),
                        m.getString("status"),
                        m.getInt("turn"),
                        m.getBoolean("yourMove"),
                        deadline
                    )
                );
            }
            return matches;
        } catch (JSONException e) {
            return null;
        }
    }
}
