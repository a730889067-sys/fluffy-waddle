package com.sakinah.app;

import java.util.Calendar;
import java.util.TimeZone;

/**
 * Shared prayer-time calculation for the UI and Android alarms.
 * Umm al-Qura configuration: Fajr 18.5 degrees, Isha 90 minutes after Maghrib.
 * Asr uses the Shafi'i shadow factor of one.
 */
final class PrayerTimes {
    private PrayerTimes() {}

    static int[] forDate(Calendar date, double latitude, double longitude) {
        Calendar local = (Calendar) date.clone();
        local.set(Calendar.HOUR_OF_DAY, 12);
        local.set(Calendar.MINUTE, 0);
        local.set(Calendar.SECOND, 0);
        local.set(Calendar.MILLISECOND, 0);

        int day = local.get(Calendar.DAY_OF_YEAR);
        double g = 2.0 * Math.PI / 365.0 * (day - 1);
        double equationOfTime = 229.18 * (0.000075
                + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
                - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
        double declination = 0.006918
                - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g)
                - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
                - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);

        double zoneHours = TimeZone.getDefault().getOffset(local.getTimeInMillis()) / 3600000.0;
        double solarNoon = 12.0 + zoneHours - longitude / 15.0 - equationOfTime / 60.0;
        double lat = Math.toRadians(latitude);

        double fajr = solarNoon - hourAngle(-18.5, lat, declination);
        double sunrise = solarNoon - hourAngle(-0.833, lat, declination);
        double sunset = solarNoon + hourAngle(-0.833, lat, declination);
        double diff = Math.abs(lat - declination);
        double asrAltitude = Math.toDegrees(Math.atan(1.0 / (1.0 + Math.tan(diff))));
        double asr = solarNoon + hourAngle(asrAltitude, lat, declination);

        int maghribMinute = (ceilMinute(sunset) + 1) % 1440;
        int ishaMinute = (maghribMinute + 90) % 1440;
        return new int[] {
                ceilMinute(fajr), ceilMinute(sunrise), ceilMinute(solarNoon),
                ceilMinute(asr), maghribMinute, ishaMinute
        };
    }

    private static double hourAngle(double altitudeDegrees, double lat, double dec) {
        double altitude = Math.toRadians(altitudeDegrees);
        double denominator = Math.cos(lat) * Math.cos(dec);
        if (Math.abs(denominator) < 1e-12) return 0.0;
        double cosine = (Math.sin(altitude) - Math.sin(lat) * Math.sin(dec)) / denominator;
        cosine = Math.max(-1.0, Math.min(1.0, cosine));
        return Math.toDegrees(Math.acos(cosine)) / 15.0;
    }

    private static int ceilMinute(double hours) {
        double normalized = ((hours % 24.0) + 24.0) % 24.0;
        return (int) Math.ceil(normalized * 60.0 - 1e-8);
    }
}
