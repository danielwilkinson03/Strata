package io.github.danielwilkinson03.strata;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** The home screen widget: whose turn it is in each match, and the time left. */
public class TurnWidget extends AppWidgetProvider {

    /** In dp. Below these there is no room for one match in large print, or for a clock beside a name. */
    private static final int LOW = 100;
    private static final int NARROW = 200;
    private static final int ROW = 50;
    private static final int MORE = 22;
    private static final int EDGES = 20;

    static boolean isPlaced(Context context) {
        return ids(context).length > 0;
    }

    private static int[] ids(Context context) {
        AppWidgetManager widgets = AppWidgetManager.getInstance(context);
        // A few devices have no widgets at all.
        return widgets == null ? new int[0] : widgets.getAppWidgetIds(new ComponentName(context, TurnWidget.class));
    }

    /** Shows what is known now, on every copy of the widget. */
    static void draw(Context context) {
        int[] ids = ids(context);
        if (ids.length == 0) return;
        AppWidgetManager widgets = AppWidgetManager.getInstance(context);
        WidgetData data = new WidgetData(context);
        boolean connected = data.key() != null;
        List<WidgetData.Match> matches = data.matches();
        long now = System.currentTimeMillis();
        for (int id : ids) widgets.updateAppWidget(id, fit(context, connected, matches, now, widgets.getAppWidgetOptions(id)));
        if (matches != null) WidgetJob.whenTimeIsUp(context, matches, now);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager widgets, int[] ids) {
        draw(context);
        WidgetJob.regularly(context);
        WidgetJob.now(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager widgets, int id, Bundle options) {
        draw(context);
    }

    @Override
    public void onDisabled(Context context) {
        WidgetJob.stop(context);
    }

    private static RemoteViews fit(
        Context context,
        boolean connected,
        List<WidgetData.Match> matches,
        long now,
        Bundle options
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            List<SizeF> sizes = options.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);
            if (sizes != null && !sizes.isEmpty()) {
                Map<SizeF, RemoteViews> views = new LinkedHashMap<>();
                for (SizeF s : sizes) views.put(s, build(context, connected, matches, now, s.getWidth(), s.getHeight()));
                return new RemoteViews(views);
            }
        }
        // Held upright, a widget has its smallest width and its largest height.
        int width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, NARROW);
        int height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, LOW);
        return build(context, connected, matches, now, width, height);
    }

    static RemoteViews build(
        Context context,
        boolean connected,
        List<WidgetData.Match> matches,
        long now,
        float width,
        float height
    ) {
        RemoteViews widget = new RemoteViews(context.getPackageName(), R.layout.widget);
        // The home screen changes the widget it already shows, so whatever was there before has to go.
        widget.removeAllViews(R.id.widget_matches);
        widget.setViewVisibility(R.id.widget_message, View.GONE);
        widget.setViewVisibility(R.id.widget_more, View.GONE);
        widget.setOnClickPendingIntent(R.id.widget, open(context, null));
        if (!connected) return say(context, widget, R.string.widget_sign_in);
        if (matches == null) return say(context, widget, R.string.widget_loading);
        if (matches.isEmpty()) return say(context, widget, R.string.widget_empty);

        // Larger print needs taller rows.
        float print = Math.max(1, context.getResources().getConfiguration().fontScale);
        boolean low = height < LOW * print;
        boolean one = low || width < NARROW || matches.size() == 1;
        int fits = one ? 1 : Math.max(1, (int) ((height - EDGES) / (ROW * print)));
        if (fits > 1 && matches.size() > fits)
            fits = Math.max(1, (int) ((height - EDGES - MORE * print) / (ROW * print)));
        for (WidgetData.Match m : new ArrayList<>(matches).subList(0, Math.min(fits, matches.size())))
            widget.addView(R.id.widget_matches, match(context, m, now, one && !low));
        int more = matches.size() - fits;
        if (more > 0 && !low) {
            widget.setViewVisibility(R.id.widget_more, View.VISIBLE);
            widget.setTextViewText(R.id.widget_more, context.getString(R.string.widget_more, more));
        }
        return widget;
    }

    private static RemoteViews say(Context context, RemoteViews widget, int text) {
        widget.setViewVisibility(R.id.widget_message, View.VISIBLE);
        widget.setTextViewText(R.id.widget_message, context.getString(text));
        return widget;
    }

    private static RemoteViews match(Context context, WidgetData.Match m, long now, boolean large) {
        RemoteViews view = new RemoteViews(
            context.getPackageName(),
            large ? R.layout.widget_large : R.layout.widget_row
        );
        boolean timed = m.deadline() != WidgetData.Match.NONE;
        long left = m.deadline() - now;
        // The next turn has begun, but this phone has not heard about it yet.
        boolean over = timed && left <= 0;
        view.setTextViewText(R.id.widget_status, over ? context.getString(R.string.widget_time_up) : m.status());
        view.setTextColor(R.id.widget_status, context.getColor(m.yourMove() && !over ? R.color.widget_gold : R.color.widget_text));
        view.setTextViewText(
            R.id.widget_title,
            m.turn() > 0 ? context.getString(R.string.widget_title, m.turn(), m.title()) : m.title()
        );
        if (timed && !over) {
            // Counts down by itself, without waking the app.
            view.setViewVisibility(R.id.widget_clock, View.VISIBLE);
            view.setChronometer(R.id.widget_clock, SystemClock.elapsedRealtime() + left, null, true);
            view.setChronometerCountDown(R.id.widget_clock, true);
        }
        view.setOnClickPendingIntent(R.id.widget_match, open(context, m.id()));
        return view;
    }

    /** Opens the app, at this match if there is one. The app reads the address in src/online/widget.ts. */
    private static PendingIntent open(Context context, String match) {
        Intent intent = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (match == null) intent.setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        else intent.setAction(Intent.ACTION_VIEW).setData(Uri.parse("strata://match/" + match));
        return PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
