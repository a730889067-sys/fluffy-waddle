package com.sakinah.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;

import java.util.Calendar;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

public final class ReminderScheduler {
    private static final String PREFS = "sakinah_native_reminders";
    private static final String IDS = "scheduled_ids";
    private static final int WINDOW_DAYS = 30;

    private ReminderScheduler() { }

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void scheduleDaily(Context context, String id, int hour, int minute,
                              String title, String body, boolean sound, boolean vibration) {
        if (id == null || id.trim().isEmpty()) return;
        SharedPreferences p = prefs(context);
        Set<String> ids = new HashSet<>(p.getStringSet(IDS, new HashSet<>()));
        ids.add(id);
        p.edit()
                .putStringSet(IDS, ids)
                .putBoolean(id + "_enabled", true)
                .putInt(id + "_hour", Math.max(0, Math.min(23, hour)))
                .putInt(id + "_minute", Math.max(0, Math.min(59, minute)))
                .putString(id + "_title", title == null ? "سكينة" : title)
                .putString(id + "_body", body == null ? "حان وقت وردك من الأذكار" : body)
                .putBoolean(id + "_sound", sound)
                .putBoolean(id + "_vibration", vibration)
                .apply();

        cancelLegacy(context, id);
        scheduleWindow(context, id);
    }

    static void cancelDaily(Context context, String id) {
        if (id == null || id.trim().isEmpty()) return;
        SharedPreferences p = prefs(context);
        Set<String> ids = new HashSet<>(p.getStringSet(IDS, new HashSet<>()));
        ids.remove(id);
        p.edit().putStringSet(IDS, ids).putBoolean(id + "_enabled", false).apply();
        cancelLegacy(context, id);
        cancelWindow(context, id);
    }

    /*
     * Queue each date separately for the next 30 days. This avoids relying
     * on a single repeating alarm or a single callback to create tomorrow's alarm.
     */
    private static void scheduleWindow(Context context, String id) {
        SharedPreferences p = prefs(context);
        if (!p.getBoolean(id + "_enabled", false)) return;

        int hour = Math.max(0, Math.min(23, p.getInt(id + "_hour", 7)));
        int minute = Math.max(0, Math.min(59, p.getInt(id + "_minute", 0)));
        String title = p.getString(id + "_title", "سكينة");
        String body = p.getString(id + "_body", "حان وقت وردك من الأذكار");
        boolean sound = p.getBoolean(id + "_sound", true);
        boolean vibration = p.getBoolean(id + "_vibration", true);

        Calendar now = Calendar.getInstance();
        Calendar firstDay = (Calendar) now.clone();
        firstDay.set(Calendar.HOUR_OF_DAY, 12);
        firstDay.set(Calendar.MINUTE, 0);
        firstDay.set(Calendar.SECOND, 0);
        firstDay.set(Calendar.MILLISECOND, 0);

        for (int offset = 0; offset < WINDOW_DAYS; offset++) {
            Calendar day = (Calendar) firstDay.clone();
            day.add(Calendar.DAY_OF_YEAR, offset);
            Calendar trigger = (Calendar) day.clone();
            trigger.set(Calendar.HOUR_OF_DAY, hour);
            trigger.set(Calendar.MINUTE, minute);
            trigger.set(Calendar.SECOND, 0);
            trigger.set(Calendar.MILLISECOND, 0);
            if (!trigger.after(now)) continue;

            scheduleAt(context, id, dayKey(day), trigger.getTimeInMillis(),
                    title, body, sound, vibration);
        }
    }

    private static void scheduleAt(Context context, String id, String dateKey, long atMillis,
                                   String title, String body, boolean sound, boolean vibration) {
        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.setAction(ReminderReceiver.ACTION_SHOW);
        intent.setData(alarmUri(id, dateKey));
        intent.putExtra("reminderId", id);
        intent.putExtra("notificationId", Math.abs(id.hashCode() % 100000) + 1);
        intent.putExtra("title", title);
        intent.putExtra("body", body);
        intent.putExtra("sound", sound);
        intent.putExtra("vibration", vibration);

        PendingIntent pi = PendingIntent.getBroadcast(context, id.hashCode(), intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;
        try {
            // Daily reminders do not require exact-alarm access.
            if (Build.VERSION.SDK_INT >= 23) {
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pi);
            } else {
                alarms.set(AlarmManager.RTC_WAKEUP, atMillis, pi);
            }
        } catch (Exception ignored) { }
    }

    static void refresh(Context context, String id) {
        if (id == null || id.trim().isEmpty()) return;
        if (prefs(context).getBoolean(id + "_enabled", false)) {
            scheduleWindow(context, id);
        }
    }

    private static String dayKey(Calendar day) {
        return String.format(Locale.US, "%04d%02d%02d",
                day.get(Calendar.YEAR), day.get(Calendar.MONTH) + 1,
                day.get(Calendar.DAY_OF_MONTH));
    }

    private static Uri alarmUri(String id, String dateKey) {
        return Uri.parse("sakinah://reminder/" + Uri.encode(id) + "/" + dateKey);
    }

    private static void cancelLegacy(Context context, String id) {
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

    private static void cancelAt(Context context, String id, String dateKey) {
        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.setAction(ReminderReceiver.ACTION_SHOW);
        intent.setData(alarmUri(id, dateKey));
        PendingIntent pi = PendingIntent.getBroadcast(context, id.hashCode(), intent,
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (pi != null) {
            AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (alarms != null) alarms.cancel(pi);
            pi.cancel();
        }
    }

    private static void cancelWindow(Context context, String id) {
        Calendar day = Calendar.getInstance();
        day.set(Calendar.HOUR_OF_DAY, 12);
        day.set(Calendar.MINUTE, 0);
        day.set(Calendar.SECOND, 0);
        day.set(Calendar.MILLISECOND, 0);
        day.add(Calendar.DAY_OF_YEAR, -1);
        for (int offset = 0; offset < WINDOW_DAYS + 3; offset++) {
            cancelAt(context, id, dayKey(day));
            day.add(Calendar.DAY_OF_YEAR, 1);
        }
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
        if (alarms != null) {
            alarms.set(AlarmManager.RTC_WAKEUP,
                    System.currentTimeMillis() + 10 * 60 * 1000L, pi);
        }
    }

    static void cancelAll(Context context) {
        SharedPreferences p = prefs(context);
        Set<String> ids = new HashSet<>(p.getStringSet(IDS, new HashSet<>()));
        for (String id : ids) {
            cancelLegacy(context, id);
            cancelWindow(context, id);
        }
        p.edit().clear().apply();
    }

    static void restore(Context context) {
        SharedPreferences p = prefs(context);
        Set<String> ids = new HashSet<>(p.getStringSet(IDS, new HashSet<>()));
        for (String id : ids) {
            cancelLegacy(context, id);
            if (p.getBoolean(id + "_enabled", false)) scheduleWindow(context, id);
        }
    }
}