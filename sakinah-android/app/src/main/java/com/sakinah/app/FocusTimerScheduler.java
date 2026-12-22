package com.sakinah.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

public final class FocusTimerScheduler {
    private static final String PREFS = "sakinah_focus_timer";
    private static final String END_AT = "end_at";
    private FocusTimerScheduler() {}

    static void schedule(Context context, long delayMs) {
        long endAt = System.currentTimeMillis() + Math.max(1000L, delayMs);
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong(END_AT, endAt).apply();
        setAlarm(context, endAt);
    }

    static void cancel(Context context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(END_AT).apply();
        Intent intent = new Intent(context, TimerReceiver.class);
        PendingIntent pi = PendingIntent.getBroadcast(context, 992, intent,
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (pi != null) {
            AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (alarms != null) alarms.cancel(pi);
            pi.cancel();
        }
    }

    static void restore(Context context) {
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long endAt = p.getLong(END_AT, 0L);
        if (endAt <= 0L) return;
        setAlarm(context, Math.max(System.currentTimeMillis() + 1000L, endAt));
    }

    private static void setAlarm(Context context, long triggerAt) {
        Intent intent = new Intent(context, TimerReceiver.class);
        PendingIntent pi = PendingIntent.getBroadcast(context, 992, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) alarms.set(AlarmManager.RTC_WAKEUP, triggerAt, pi);
    }
}
