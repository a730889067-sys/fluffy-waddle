package com.sakinah.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import java.util.Calendar;
import java.util.HashSet;
import java.util.Set;

public final class ReminderScheduler {
    private static final String PREFS = "sakinah_native_reminders";
    private static final String IDS = "scheduled_ids";
    private ReminderScheduler() {}

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void scheduleDaily(Context context, String id, int hour, int minute,
                              String title, String body, boolean sound, boolean vibration) {
        SharedPreferences p = prefs(context);
        Set<String> ids = new HashSet<>(p.getStringSet(IDS, new HashSet<>()));
        ids.add(id);
        p.edit()
            .putStringSet(IDS, ids)
            .putBoolean(id + "_enabled", true)
            .putInt(id + "_hour", hour)
            .putInt(id + "_minute", minute)
            .putString(id + "_title", title)
            .putString(id + "_body", body)
            .putBoolean(id + "_sound", sound)
            .putBoolean(id + "_vibration", vibration)
            .apply();
        schedule(context, id, hour, minute, title, body, sound, vibration);
    }

    static void cancelDaily(Context context, String id) {
        SharedPreferences p = prefs(context);
        Set<String> ids = new HashSet<>(p.getStringSet(IDS, new HashSet<>()));
        ids.remove(id);
        p.edit().putStringSet(IDS, ids).putBoolean(id + "_enabled", false).apply();
        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.setAction(ReminderReceiver.ACTION_SHOW);
        PendingIntent pi = PendingIntent.getBroadcast(context, id.hashCode(), intent,
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (pi != null) {
            AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (alarms != null) alarms.cancel(pi);
            pi.cancel();
        }
    }

    private static void schedule(Context context, String id, int hour, int minute,
                                 String title, String body, boolean sound, boolean vibration) {
        Calendar now = Calendar.getInstance();
        Calendar next = (Calendar) now.clone();
        next.set(Calendar.HOUR_OF_DAY, hour);
        next.set(Calendar.MINUTE, minute);
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        if (!next.after(now)) next.add(Calendar.DAY_OF_YEAR, 1);

        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.setAction(ReminderReceiver.ACTION_SHOW);
        intent.putExtra("notificationId", Math.abs(id.hashCode() % 100000) + 1);
        intent.putExtra("title", title);
        intent.putExtra("body", body);
        intent.putExtra("sound", sound);
        intent.putExtra("vibration", vibration);
        PendingIntent pi = PendingIntent.getBroadcast(context, id.hashCode(), intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) alarms.setInexactRepeating(AlarmManager.RTC_WAKEUP,
                next.getTimeInMillis(), AlarmManager.INTERVAL_DAY, pi);
    }

    static void scheduleSnooze(Context context, String title, String body,
                               boolean sound, boolean vibration) {
        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.setAction(ReminderReceiver.ACTION_SHOW);
        intent.putExtra("notificationId", 8701);
        intent.putExtra("title", title);
        intent.putExtra("body", body);
        intent.putExtra("sound", sound);
        intent.putExtra("vibration", vibration);
        PendingIntent pi = PendingIntent.getBroadcast(context, 8701, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) alarms.set(AlarmManager.RTC_WAKEUP,
                System.currentTimeMillis() + 10 * 60 * 1000L, pi);
    }

    static void cancelAll(Context context) {
        SharedPreferences p = prefs(context);
        Set<String> ids = new HashSet<>(p.getStringSet(IDS, new HashSet<>()));
        for (String id : ids) {
            Intent intent = new Intent(context, ReminderReceiver.class);
            intent.setAction(ReminderReceiver.ACTION_SHOW);
            PendingIntent pi = PendingIntent.getBroadcast(context, id.hashCode(), intent,
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (pi != null) {
                AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
                if (alarms != null) alarms.cancel(pi);
                pi.cancel();
            }
        }
        p.edit().clear().apply();
    }

    static void restore(Context context) {
        SharedPreferences p = prefs(context);
        Set<String> ids = p.getStringSet(IDS, new HashSet<>());
        for (String id : ids) {
            if (!p.getBoolean(id + "_enabled", false)) continue;
            schedule(context, id,
                    p.getInt(id + "_hour", 7),
                    p.getInt(id + "_minute", 0),
                    p.getString(id + "_title", "سكينة"),
                    p.getString(id + "_body", "حان وقت وردك من الأذكار"),
                    p.getBoolean(id + "_sound", true),
                    p.getBoolean(id + "_vibration", true));
        }
    }
}
