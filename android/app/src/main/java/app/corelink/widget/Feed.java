package app.corelink.widget;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Reads today's open tasks and reminders (read-only widget_today, migration 007). */
final class Feed {
    static final int NO_KEY = 1;
    static final int BAD_KEY = 2;

    private Feed() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("corelink", Context.MODE_PRIVATE);
    }

    static String key(Context context) {
        return prefs(context).getString("widgetKey", null);
    }

    static void saveKey(Context context, String key) {
        prefs(context).edit().putString("widgetKey", key).apply();
    }

    static void saveLast(Context context, String json) {
        prefs(context).edit().putString("last", json).apply();
    }

    static String last(Context context) {
        return prefs(context).getString("last", null);
    }

    static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    /** Returns the JSON text, or throws FeedError. */
    static String fetch(Context context) throws Exception {
        String key = key(context);
        if (key == null) throw new FeedError(NO_KEY);
        JSONObject body = new JSONObject().put("p_key", key).put("p_day", today());
        HttpURLConnection http = (HttpURLConnection) new URL(BuildConfig.SUPABASE_URL + "/rest/v1/rpc/widget_today").openConnection();
        try {
            http.setConnectTimeout(15000);
            http.setReadTimeout(15000);
            http.setRequestMethod("POST");
            http.setDoOutput(true);
            http.setRequestProperty("apikey", BuildConfig.SUPABASE_KEY);
            http.setRequestProperty("Content-Type", "application/json");
            try (OutputStream out = http.getOutputStream()) {
                out.write(body.toString().getBytes(StandardCharsets.UTF_8));
            }
            int code = http.getResponseCode();
            if (code == 401 || code == 403) throw new FeedError(BAD_KEY);
            if (code >= 400) {
                String err = read(http.getErrorStream());
                if (err.contains("Invalid widget key")) throw new FeedError(BAD_KEY);
                throw new Exception("HTTP " + code);
            }
            String json = read(http.getInputStream());
            new JSONObject(json); // must parse
            return json;
        } finally {
            http.disconnect();
        }
    }

    static JSONArray list(JSONObject feed, String name) {
        JSONArray list = feed.optJSONArray(name);
        return list == null ? new JSONArray() : list;
    }

    private static String read(InputStream in) throws Exception {
        if (in == null) return "";
        try (InputStream stream = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[4096];
            int n;
            while ((n = stream.read(buffer)) > 0) out.write(buffer, 0, n);
            return out.toString("UTF-8");
        }
    }

    static final class FeedError extends Exception {
        final int kind;
        FeedError(int kind) { this.kind = kind; }
    }
}
