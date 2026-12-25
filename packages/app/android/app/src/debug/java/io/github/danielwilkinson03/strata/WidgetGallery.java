package io.github.danielwilkinson03.strata;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Chronometer;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import java.util.List;

/** Shows the widget at the sizes a home screen can give it, to look at in one picture. */
public class WidgetGallery extends Activity {

    private static final long HOUR = 3_600_000;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        long now = System.currentTimeMillis();
        List<WidgetData.Match> all = List.of(
            new WidgetData.Match("a", "Ben and Cleo", "Your move", 42, true, now + 4 * HOUR),
            new WidgetData.Match("b", "Maximiliana, Bartholomew, Alexandria and Christopher", "Your move", 299, true, now + 11 * HOUR),
            new WidgetData.Match("c", "Dan", "Waiting for Maximiliana, Bartholomew and Alexandria", 7, false, now + HOUR / 3),
            new WidgetData.Match("d", "Eve and Finn", "Your move", 120, true, now - 5000),
            new WidgetData.Match("e", "Gus", "Waiting to start", 0, false, WidgetData.Match.NONE)
        );
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setBackgroundColor(Color.GRAY);
        list.setPadding(dp(12), dp(60), dp(12), dp(12));
        add(list, true, all, 340, 60);
        add(list, true, all, 160, 110);
        add(list, true, all.subList(1, 2), 240, 110);
        add(list, true, all, 340, 200);
        add(list, true, all, 340, 290);
        add(list, false, null, 160, 110);
        add(list, true, List.of(), 240, 60);
        ScrollView screen = new ScrollView(this);
        screen.addView(list);
        setContentView(screen);
    }

    private void add(LinearLayout list, boolean connected, List<WidgetData.Match> matches, int width, int height) {
        FrameLayout place = new FrameLayout(this);
        long now = System.currentTimeMillis();
        View widget = TurnWidget.build(this, connected, matches, now, width, height).apply(this, place);
        stopClocks(widget);
        place.addView(widget);
        LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(dp(width), dp(height));
        size.bottomMargin = dp(8);
        list.addView(place, size);
    }

    /**
     * So many clocks, each ticking at its own moment, leave no half second in which nothing moves, and the check can
     * only read a screen that stands still. It tries a running clock on the home screen instead.
     */
    private static void stopClocks(View view) {
        if (view instanceof Chronometer clock) clock.stop();
        if (view instanceof ViewGroup group)
            for (int i = 0; i < group.getChildCount(); i++) stopClocks(group.getChildAt(i));
    }

    private int dp(int n) {
        return Math.round(n * getResources().getDisplayMetrics().density);
    }
}
