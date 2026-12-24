package io.github.danielwilkinson03.strata;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Android repeats the way the app was first opened when it brings it back later. A tap on the widget counts once.
        boolean again =
            savedInstanceState != null || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (again && Intent.ACTION_VIEW.equals(getIntent().getAction())) setIntent(new Intent(Intent.ACTION_MAIN));
        registerPlugin(HomeWidgetPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    public void onStop() {
        super.onStop();
        // The player may just have finished a turn.
        WidgetJob.now(this);
    }
}
