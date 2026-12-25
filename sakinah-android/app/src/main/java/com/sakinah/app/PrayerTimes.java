package com.sakinah.app;

import java.util.Calendar;
import java.util.TimeZone;

final class PrayerTimes {
    private PrayerTimes() {}
    static int[] forDate(Calendar date, double latitude, double longitude) {
        Calendar local = (Calendar) date.clone();
        local.set(Calendar.HOUR_OF_DAY, 12); local.set(Calendar.MINUTE, 0);
        local.set(Calendar.SECOND, 0); local.set(Calendar.MILLISECOND, 0);
        int day = local.get(Calendar.DAY_OF_YEAR);
        double g = 2.0 * Math.PI / 365.0 * (day - 1);
        double eq = 229.18 * (0.000075 + 0.001868*Math.cos(g) - 0.032077*Math.sin(g)
                - 0.014615*Math.cos(2*g) - 0.040849*Math.sin(2*g));
        double dec = 0.006918 - 0.399912*Math.cos(g) + 0.070257*Math.sin(g)
                - 0.006758*Math.cos(2*g) + 0.000907*Math.sin(2*g)
                - 0.002697*Math.cos(3*g) + 0.00148*Math.sin(3*g);
        double tz = TimeZone.getDefault().getOffset(local.getTimeInMillis()) / 3600000.0;
        double noon = 12.0 + tz - longitude/15.0 - eq/60.0;
        double lat = Math.toRadians(latitude);
        double sunrise = noon - hourAngle(-0.833, lat, dec);
        double fajr = noon - hourAngle(-18.1, lat, dec);
        double sunset = noon + hourAngle(-0.833, lat, dec);
        double isha = noon + hourAngle(-16.1, lat, dec);
        double diff = Math.abs(lat-dec);
        double asrAltitude = Math.toDegrees(Math.atan(1.0/(1.0+Math.tan(diff))));
        double asr = noon + hourAngle(asrAltitude, lat, dec);
        return new int[] {ceilMinute(fajr), ceilMinute(sunrise),
                ceilMinute(noon)+9, ceilMinute(asr)-1, ceilMinute(sunset)+7, ceilMinute(isha)-1};
    }
    private static double hourAngle(double altitudeDegrees, double lat, double dec) {
        double altitude = Math.toRadians(altitudeDegrees);
        double c = (Math.sin(altitude)-Math.sin(lat)*Math.sin(dec))/(Math.cos(lat)*Math.cos(dec));
        c = Math.max(-1.0, Math.min(1.0, c));
        return Math.toDegrees(Math.acos(c))/15.0;
    }
    private static int ceilMinute(double decimalHour) {
        double normalized = ((decimalHour%24.0)+24.0)%24.0;
        return (int)Math.ceil(normalized*60.0-1e-8);
    }
}
