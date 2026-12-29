package com.sakinah.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

public class PrayerAdhanReceiver extends BroadcastReceiver {
    private static String prayerName(String id) {
        switch (id) {
            case "fajr": return "الفجر";
            case "dhuhr": return "الظهر";
            case "asr": return "العصر";
            case "maghrib": return "المغرب";
            case "isha": return "العشاء";
            default: return "الصلاة";
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !PrayerAdhanScheduler.isEnabled(context)) return;
        String id = intent.getStringExtra("prayerId");
        if (id == null || id.trim().isEmpty()) return;

        // Refill the next 30 days before playback, so a playback failure
        // can never break the future prayer schedule.
        PrayerAdhanScheduler.scheduleAll(context);

        Intent play = new Intent(context, AdhanPlaybackService.class)
                .setAction(AdhanPlaybackService.ACTION_PLAY);
        play.putExtra("prayerId", id);
        play.putExtra("prayerName", prayerName(id));
        try {
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(play);
            else context.startService(play);
        } catch (Exception ignored) { }
    }
}