package io.github.danielwilkinson03.strata;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Hears that a notification has arrived, also while the app is closed, so that the widget changes with it. Firebase
 * shows the notification itself and is not affected. Only Google's own service may call this, see the manifest.
 */
public class PushReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        WidgetJob.now(context);
    }
}
