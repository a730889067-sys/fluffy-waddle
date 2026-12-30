package com.sakinah.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;

public final class IntervalReminderScheduler {
    private static final String PREFS = "sakinah_interval_reminders";
    private static final String ACTION_TRIGGER = "com.sakinah.app.DHIKR_INTERVAL_TRIGGER";
    private static final int REQUEST_CODE = 9361;
    private static final String DATA = "sakinah://interval/dhikr";
    private static final String KEY_ENABLED = "enabled";
    private static final String KEY_MINUTES = "minutes";
    private static final String KEY_TYPE = "type";
    private static final String KEY_SOUND = "sound";
    private static final String KEY_VIBRATION = "vibration";
    private static final String KEY_NEXT_AT = "next_at";
    private static final String KEY_MIXED_NEXT = "mixed_next";

    private IntervalReminderScheduler() { }

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void configure(Context context, int minutes, String type,
                          boolean sound, boolean vibration) {
        int safeMinutes = minutes == 15 || minutes == 20 || minutes == 30 || minutes == 60 ? minutes : 10;
        String safeType = "tasbih".equals(type) || "salawat".equals(type) ? type : "mixed";
        prefs(context).edit()
                .putBoolean(KEY_ENABLED, true)
                .putInt(KEY_MINUTES, safeMinutes)
                .putString(KEY_TYPE, safeType)
                .putBoolean(KEY_SOUND, sound)
                .putBoolean(KEY_VIBRATION, vibration)
                .putInt(KEY_MIXED_NEXT, 0)
                .apply();
        scheduleNext(context);
    }

    static boolean isEnabled(Context context) {
        return prefs(context).getBoolean(KEY_ENABLED, false);
    }

    static boolean soundEnabled(Context context) {
        return prefs(context).getBoolean(KEY_SOUND, true);
    }

    static boolean vibrationEnabled(Context context) {
        return prefs(context).getBoolean(KEY_VIBRATION, true);
    }

    static void cancel(Context context) {
        prefs(context).edit().putBoolean(KEY_ENABLED, false).remove(KEY_NEXT_AT).apply();
        PendingIntent pending = pendingIntent(context, false);
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (pending != null) {
            if (alarms != null) alarms.cancel(pending);
            pending.cancel();
        }
    }

    static void restore(Context context) {
        SharedPreferences p = prefs(context);
        if (!p.getBoolean(KEY_ENABLED, false)) return;
        long nextAt = p.getLong(KEY_NEXT_AT, 0L);
        if (nextAt > System.currentTimeMillis() + 1000L) scheduleAt(context, nextAt);
        else scheduleNext(context);
    }

    static void scheduleNext(Context context) {
        if (!isEnabled(context)) return;
        int minutes = Math.max(10, Math.min(60, prefs(context).getInt(KEY_MINUTES, 10)));
        scheduleAt(context, System.currentTimeMillis() + minutes * 60_000L);
    }

    static String nextBody(Context context) {
        SharedPreferences p = prefs(context);
        String type = p.getString(KEY_TYPE, "mixed");
        boolean useSalawat;
        if ("salawat".equals(type)) useSalawat = true;
        else if ("tasbih".equals(type)) useSalawat = false;
        else {
            int next = p.getInt(KEY_MIXED_NEXT, 0);
            useSalawat = next == 1;
            p.edit().putInt(KEY_MIXED_NEXT, useSalawat ? 0 : 1).apply();
        }
        return useSalawat
                ? "صَلِّ عَلَى النَّبِيِّ. اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى مُحَمَّدٍ."
                : "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.";
    }

    private static void scheduleAt(Context context, long atMillis) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;
        PendingIntent pending = pendingIntent(context, true);
        if (pending == null) return;
        prefs(context).edit().putLong(KEY_NEXT_AT, atMillis).apply();
        alarms.cancel(pending);
        try {
            if (Build.VERSION.SDK_INT >= 23) {
                if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) {
                    try {
                        alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pending);
                        return;
                    } catch (SecurityException ignored) { }
                }
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pending);
            } else {
                alarms.setExact(AlarmManager.RTC_WAKEUP, atMillis, pending);
            }
        } catch (Exception ignored) { }
    }

    private static PendingIntent pendingIntent(Context context, boolean create) {
        Intent intent = new Intent(context, IntervalReminderReceiver.class);
        intent.setAction(ACTION_TRIGGER);
        intent.setData(Uri.parse(DATA));
        int flags = PendingIntent.FLAG_IMMUTABLE | (create ? PendingIntent.FLAG_UPDATE_CURRENT : PendingIntent.FLAG_NO_CREATE);
        return PendingIntent.getBroadcast(context, REQUEST_CODE, intent, flags);
    }
}