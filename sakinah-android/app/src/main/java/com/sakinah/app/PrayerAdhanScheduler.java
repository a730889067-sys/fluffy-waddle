package com.sakinah.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import java.util.Calendar;
import java.util.Locale;

final class PrayerAdhanScheduler {
    static final String ACTION = "com.sakinah.app.PRAYER_ADHAN";
    private static final String PREFS = "sakinah_prayer_adhan";
    private static final String[] IDS = {"fajr", "dhuhr", "asr", "maghrib", "isha"};
    private static final int[] TIME_INDEX = {0, 2, 3, 4, 5};
    private static final int REQUEST_BASE = 5100;
    private static final int WINDOW_DAYS = 30;

    private PrayerAdhanScheduler() { }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void configure(Context context, boolean enabled, double latitude, double longitude) {
        boolean valid = validCoordinates(latitude, longitude);
        SharedPreferences.Editor editor = prefs(context).edit().putBoolean("enabled", enabled && valid);
        if (enabled && valid) editor.putFloat("lat", (float) latitude).putFloat("lon", (float) longitude);
        editor.apply();
        if (enabled && valid) scheduleAll(context);
        else cancelAll(context);
    }

    static void restore(Context context) {
        if (prefs(context).getBoolean("enabled", false)) scheduleAll(context);
    }

    static boolean isEnabled(Context context) {
        return prefs(context).getBoolean("enabled", false);
    }

    private static boolean validCoordinates(double latitude, double longitude) {
        return Double.isFinite(latitude) && Double.isFinite(longitude)
                && latitude >= -90.0 && latitude <= 90.0
                && longitude >= -180.0 && longitude <= 180.0;
    }

    /*
     * Maintain a rolling 30-day queue. Each prayer/day has its own PendingIntent,
     * so a missed alarm cannot break the chain for the following days.
     */
    static void scheduleAll(Context context) {
        SharedPreferences settings = prefs(context);
        if (!settings.getBoolean("enabled", false)) return;

        double latitude = settings.getFloat("lat", 0f);
        double longitude = settings.getFloat("lon", 0f);
        if (!validCoordinates(latitude, longitude)) return;

        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;

        cancelLegacyAlarms(context);

        Calendar now = Calendar.getInstance();
        Calendar firstDay = (Calendar) now.clone();
        firstDay.set(Calendar.HOUR_OF_DAY, 12);
        firstDay.set(Calendar.MINUTE, 0);
        firstDay.set(Calendar.SECOND, 0);
        firstDay.set(Calendar.MILLISECOND, 0);

        for (int offset = 0; offset < WINDOW_DAYS; offset++) {
            Calendar prayerDay = (Calendar) firstDay.clone();
            prayerDay.add(Calendar.DAY_OF_YEAR, offset);
            int[] times = PrayerTimes.forDate(prayerDay, latitude, longitude);
            String dateKey = dateKey(prayerDay);

            for (int i = 0; i < IDS.length; i++) {
                int minutes = times[TIME_INDEX[i]];
                if (minutes < 0 || minutes >= 24 * 60) continue;

                Calendar trigger = (Calendar) prayerDay.clone();
                trigger.set(Calendar.HOUR_OF_DAY, minutes / 60);
                trigger.set(Calendar.MINUTE, minutes % 60);
                trigger.set(Calendar.SECOND, 0);
                trigger.set(Calendar.MILLISECOND, 0);
                if (trigger.after(now)) {
                    scheduleAt(context, IDS[i], dateKey, trigger.getTimeInMillis());
                }
            }
        }
    }

    private static String dateKey(Calendar date) {
        return String.format(Locale.US, "%04d%02d%02d",
                date.get(Calendar.YEAR), date.get(Calendar.MONTH) + 1,
                date.get(Calendar.DAY_OF_MONTH));
    }

    private static Uri alarmUri(String id, String dateKey) {
        return Uri.parse("sakinah://prayer/" + id + "/" + dateKey);
    }

    private static void scheduleAt(Context context, String id, String dateKey, long atMillis) {
        int index = indexOf(id);
        if (index < 0) return;

        Intent intent = new Intent(context, PrayerAdhanReceiver.class);
        intent.setAction(ACTION);
        intent.setData(alarmUri(id, dateKey));
        intent.putExtra("prayerId", id);
        intent.putExtra("prayerDate", dateKey);

        PendingIntent pendingIntent = PendingIntent.getBroadcast(context, REQUEST_BASE + index,
                intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;

        try {
            if (Build.VERSION.SDK_INT >= 31 && !alarms.canScheduleExactAlarms()) {
                if (Build.VERSION.SDK_INT >= 23) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pendingIntent);
                else alarms.set(AlarmManager.RTC_WAKEUP, atMillis, pendingIntent);
            } else if (Build.VERSION.SDK_INT >= 23) {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pendingIntent);
            } else {
                alarms.setExact(AlarmManager.RTC_WAKEUP, atMillis, pendingIntent);
            }
        } catch (SecurityException exception) {
            try {
                if (Build.VERSION.SDK_INT >= 23) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pendingIntent);
                else alarms.set(AlarmManager.RTC_WAKEUP, atMillis, pendingIntent);
            } catch (Exception ignored) { }
        } catch (Exception ignored) { }
    }

    private static int indexOf(String id) {
        for (int i = 0; i < IDS.length; i++) if (IDS[i].equals(id)) return i;
        return -1;
    }

    private static void cancelLegacyAlarms(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        for (int i = 0; i < IDS.length; i++) {
            Intent intent = new Intent(context, PrayerAdhanReceiver.class);
            intent.setAction(ACTION);
            PendingIntent pendingIntent = PendingIntent.getBroadcast(context, REQUEST_BASE + i,
                    intent, PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (pendingIntent != null) {
                if (alarms != null) alarms.cancel(pendingIntent);
                pendingIntent.cancel();
            }
        }
    }

    private static void cancelAt(Context context, String id, String dateKey) {
        int index = indexOf(id);
        if (index < 0) return;
        Intent intent = new Intent(context, PrayerAdhanReceiver.class);
        intent.setAction(ACTION);
        intent.setData(alarmUri(id, dateKey));
        PendingIntent pendingIntent = PendingIntent.getBroadcast(context, REQUEST_BASE + index,
                intent, PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (pendingIntent != null) {
            AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (alarms != null) alarms.cancel(pendingIntent);
            pendingIntent.cancel();
        }
    }

    static void cancelAll(Context context) {
        cancelLegacyAlarms(context);
        Calendar day = Calendar.getInstance();
        day.set(Calendar.HOUR_OF_DAY, 12);
        day.set(Calendar.MINUTE, 0);
        day.set(Calendar.SECOND, 0);
        day.set(Calendar.MILLISECOND, 0);
        day.add(Calendar.DAY_OF_YEAR, -1);
        for (int offset = 0; offset < WINDOW_DAYS + 3; offset++) {
            String key = dateKey(day);
            for (String id : IDS) cancelAt(context, id, key);
            day.add(Calendar.DAY_OF_YEAR, 1);
        }
    }
}