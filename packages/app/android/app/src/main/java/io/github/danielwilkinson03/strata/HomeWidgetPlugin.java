package io.github.danielwilkinson03.strata;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.os.Bundle;
import android.widget.RemoteViews;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Lets the app hand the widget its key. `src/online/widget.ts` describes each method. */
@CapacitorPlugin(name = "HomeWidget")
public class HomeWidgetPlugin extends Plugin {

    @PluginMethod
    public void status(PluginCall call) {
        AppWidgetManager widgets = AppWidgetManager.getInstance(getContext());
        call.resolve(
            new JSObject()
                .put("connected", new WidgetData(getContext()).key() != null)
                .put("placed", TurnWidget.isPlaced(getContext()))
                .put("canAdd", widgets != null && widgets.isRequestPinAppWidgetSupported())
        );
    }

    @PluginMethod
    public void connect(PluginCall call) {
        String server = call.getString("server");
        String key = call.getString("key");
        if (server == null || key == null) {
            call.reject("Something is missing");
            return;
        }
        new WidgetData(getContext()).connect(server, key);
        update();
        call.resolve();
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        WidgetData data = new WidgetData(getContext());
        String key = data.key();
        data.disconnect();
        update();
        call.resolve(new JSObject().put("key", key == null ? JSObject.NULL : key));
    }

    @PluginMethod
    public void add(PluginCall call) {
        ComponentName widget = new ComponentName(getContext(), TurnWidget.class);
        Bundle question = new Bundle();
        question.putParcelable(
            AppWidgetManager.EXTRA_APPWIDGET_PREVIEW,
            new RemoteViews(getContext().getPackageName(), R.layout.widget_preview)
        );
        boolean asked = AppWidgetManager.getInstance(getContext()).requestPinAppWidget(widget, question, null);
        if (asked) call.resolve();
        else call.reject("The home screen does not take widgets");
    }

    private void update() {
        TurnWidget.draw(getContext());
        WidgetJob.now(getContext());
    }
}
