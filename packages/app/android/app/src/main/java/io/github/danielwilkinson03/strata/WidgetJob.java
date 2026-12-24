package io.github.danielwilkinson03.strata;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.json.JSONException;

/**
 * Asks the server what the widget should show. It runs when a notification arrives, when the player leaves the app,
 * when a turn runs out, and every half hour in case notifications are off. Without a widget it never runs.
 */
public class WidgetJob extends JobService {

    private static final int NOW = 7301;
    private static final int REGULAR = 7302;
    private static final int TIME_UP = 7303;
    private static final long HALF_HOUR = 30 * 60_000L;
    /** A bot finishes the turn first, and then the next one starts. */
    private static final long NEXT_TURN_MS = 10_000;
    private static final int PATIENCE_MS = 15_000;

    /** Looks as soon as the phone allows, if there is a widget to update. */
    static void now(Context context) {
        if (!TurnWidget.isPlaced(context)) return;
        JobScheduler jobs = context.getSystemService(JobScheduler.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // Phones allow only so many urgent jobs a day. After that it has to queue.
            if (jobs.schedule(online(context, NOW).setExpedited(true).build()) == JobScheduler.RESULT_SUCCESS) return;
        }
        jobs.schedule(online(context, NOW).build());
    }

    static void regularly(Context context) {
        JobScheduler jobs = context.getSystemService(JobScheduler.class);
        if (jobs.getPendingJob(REGULAR) == null) jobs.schedule(online(context, REGULAR).setPeriodic(HALF_HOUR).build());
    }

    /** Works without a connection too, because a clock that has run out must not stay on the screen. */
    static void whenTimeIsUp(Context context, List<WidgetData.Match> matches, long now) {
        JobScheduler jobs = context.getSystemService(JobScheduler.class);
        long next = Long.MAX_VALUE;
        for (WidgetData.Match m : matches) if (m.deadline() > now) next = Math.min(next, m.deadline());
        if (next == Long.MAX_VALUE) jobs.cancel(TIME_UP);
        else jobs.schedule(job(context, TIME_UP).setMinimumLatency(next - now).build());
    }

    static void stop(Context context) {
        JobScheduler jobs = context.getSystemService(JobScheduler.class);
        for (int id : new int[] { NOW, REGULAR, TIME_UP }) jobs.cancel(id);
    }

    private static JobInfo.Builder job(Context context, int id) {
        return new JobInfo.Builder(id, new ComponentName(context, WidgetJob.class));
    }

    private static JobInfo.Builder online(Context context, int id) {
        return job(context, id).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY);
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        if (params.getJobId() == TIME_UP) {
            TurnWidget.draw(this);
            JobScheduler jobs = getSystemService(JobScheduler.class);
            jobs.schedule(online(this, NOW).setMinimumLatency(NEXT_TURN_MS).build());
            return false;
        }
        new Thread(() -> {
            boolean again = false;
            try {
                ask();
            } catch (IOException | JSONException e) {
                Log.w("Strata", "The widget could not be updated: " + e.getClass().getSimpleName());
                again = params.getJobId() == NOW;
            }
            // Drawn even after a failure, because time has passed.
            TurnWidget.draw(this);
            jobFinished(params, again);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return params.getJobId() == NOW;
    }

    private void ask() throws IOException, JSONException {
        WidgetData data = new WidgetData(this);
        String key = data.key();
        if (key == null) return;
        HttpURLConnection request = (HttpURLConnection) new URL(data.server() + "/api/widget").openConnection();
        try {
            request.setConnectTimeout(PATIENCE_MS);
            request.setReadTimeout(PATIENCE_MS);
            request.setUseCaches(false);
            request.setRequestProperty("Authorization", "Bearer widget." + key);
            int code = request.getResponseCode();
            if (code == HttpURLConnection.HTTP_UNAUTHORIZED) data.refuse(key);
            else if (code == HttpURLConnection.HTTP_OK) data.keep(key, read(request), System.currentTimeMillis());
            else throw new IOException("The server answered " + code);
        } finally {
            request.disconnect();
        }
    }

    private static String read(HttpURLConnection request) throws IOException {
        try (InputStream in = request.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] part = new byte[8192];
            for (int n = in.read(part); n >= 0; n = in.read(part)) out.write(part, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        }
    }
}
