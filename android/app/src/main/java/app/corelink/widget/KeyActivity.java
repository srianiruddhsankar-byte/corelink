package app.corelink.widget;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Saves the widget key made in Corelink's Profile, then refreshes the widget. */
public class KeyActivity extends Activity {
    private int widgetId = AppWidgetManager.INVALID_APPWIDGET_ID;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Intent intent = getIntent();
        widgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        setResult(RESULT_CANCELED, result());

        // Link from Profile: corelink://widget#KEY
        Uri data = intent.getData();
        if (data != null && data.getFragment() != null && save(data.getFragment())) return;

        // The widget already has a key: adding another widget needs no new key.
        if (widgetId != AppWidgetManager.INVALID_APPWIDGET_ID && Feed.key(this) != null) {
            finishOk();
            return;
        }

        int pad = (int) (20 * getResources().getDisplayMetrics().density);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(pad, pad, pad, pad);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        TextView help = new TextView(this);
        help.setText("In Corelink, open Profile, then Android widget, then Make widget key. Tap \"Open in Corelink app\", or paste the key here.");
        EditText input = new EditText(this);
        input.setHint("Widget key");
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD);
        Button button = new Button(this);
        button.setText("Save");
        button.setOnClickListener(v -> {
            if (!save(input.getText().toString())) help.setText("That doesn't look like a widget key. It starts with clw_.");
        });
        box.addView(help);
        box.addView(input);
        box.addView(button);
        setContentView(box);
    }

    private boolean save(String raw) {
        String key = raw == null ? "" : raw.trim();
        if (!key.startsWith("clw_") || key.length() < 20 || key.length() > 200) return false;
        Feed.saveKey(this, key);
        TodayWidget.refreshAll(this);
        finishOk();
        return true;
    }

    private void finishOk() {
        setResult(RESULT_OK, result());
        finish();
    }

    private Intent result() {
        return new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
    }
}
