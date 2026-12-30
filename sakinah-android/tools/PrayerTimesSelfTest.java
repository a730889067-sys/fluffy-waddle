package com.sakinah.app;

import java.util.Calendar;
import java.util.TimeZone;

public final class PrayerTimesSelfTest {
    public static void main(String[] args) {
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Aden"));
        Calendar date = Calendar.getInstance();
        date.clear();
        date.set(2026, Calendar.DECEMBER, 30, 12, 0, 0);

        int[] expected = {310, 389, 726, 919, 1063, 1153};
        int[] actual = PrayerTimes.forDate(date, 15.37, 44.19);
        if (actual.length != expected.length) {
            throw new AssertionError("Expected six prayer/sunrise values");
        }
        String[] names = {"Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"};
        for (int i = 0; i < expected.length; i++) {
            if (actual[i] != expected[i]) {
                throw new AssertionError(names[i] + " expected " + expected[i]
                        + " minutes, got " + actual[i]);
            }
        }

        int[] aden = PrayerTimes.forDate(date, 12.8, 45.03);
        if (aden[0] == actual[0] && aden[4] == actual[4]) {
            throw new AssertionError("Changing coordinates did not affect prayer times");
        }
        System.out.println("PrayerTimesSelfTest OK: Sanaa + Aden, Asia/Aden, 2026-12-30");
    }
}
