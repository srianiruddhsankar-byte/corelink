package app.corelink.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** Home screen widget: today's open tasks and reminders. Tap opens Corelink. */
public class TodayWidget extends AppWidgetProvider {
    private static final int MAX_LINES = 8;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        PendingResult pending = goAsync();
        Context app = context.getApplicationContext();
        new Thread(() -> {
            try {
                CharSequence text;
                try {
                    String json = Feed.fetch(app);
                    Feed.saveLast(app, json);
                    text = render(new JSONObject(json));
                } catch (Feed.FeedError e) {
                    text = e.kind == Feed.NO_KEY
                        ? "Tap to connect: make a widget key in Corelink's Profile."
                        : "Widget key turned off. Tap to add a new one.";
                } catch (Exception e) {
                    String last = Feed.last(app);
                    text = last != null ? render(new JSONObject(last)) : "Offline. Will try again soon.";
                }
                boolean needsKey = Feed.key(app) == null;
                for (int id : ids) manager.updateAppWidget(id, views(app, text, needsKey));
            } catch (Exception ignored) {
                // Keep the last view.
            } finally {
                pending.finish();
            }
        }).start();
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, TodayWidget.class));
        if (ids.length == 0) return;
        Intent intent = new Intent(context, TodayWidget.class)
            .setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        context.sendBroadcast(intent);
    }

    private static RemoteViews views(Context context, CharSequence text, boolean needsKey) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_today);
        views.setTextViewText(R.id.widget_body, text);
        Intent open = needsKey
            ? new Intent(context, KeyActivity.class)
            : context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (open != null) {
            open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            views.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(
                context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        return views;
    }

    static CharSequence render(JSONObject feed) {
        SpannableStringBuilder out = new SpannableStringBuilder();
        JSONArray reminders = Feed.list(feed, "reminders");
        JSONArray tasks = Feed.list(feed, "tasks");
        int shown = 0;
        int total = reminders.length() + tasks.length();
        for (int i = 0; i < reminders.length() && shown < MAX_LINES; i++, shown++) {
            JSONObject r = reminders.optJSONObject(i);
            if (r != null) line(out, "⏰ ", r, false);
        }
        for (int i = 0; i < tasks.length() && shown < MAX_LINES; i++, shown++) {
            JSONObject t = tasks.optJSONObject(i);
            if (t != null) line(out, "○ ", t, t.optBoolean("late"));
        }
        if (total == 0) out.append("Nothing left for today.");
        else if (total > shown) out.append("+").append(String.valueOf(total - shown)).append(" more");
        return out;
    }

    private static void line(SpannableStringBuilder out, String mark, JSONObject item, boolean late) {
        int start = out.length();
        out.append(mark);
        String time = item.optString("time", "");
        if (!time.isEmpty() && !"null".equals(time)) out.append(time).append("  ");
        out.append(item.optString("title", ""));
        if (late) {
            out.append(" (late)");
            out.setSpan(new ForegroundColorSpan(Color.parseColor("#B5523B")), start, out.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
        out.append("\n");
    }
}
