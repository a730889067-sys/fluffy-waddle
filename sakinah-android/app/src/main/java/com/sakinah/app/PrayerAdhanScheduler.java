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
import java.util.TimeZone;

final class PrayerAdhanScheduler {
    static final String ACTION = "com.sakinah.app.PRAYER_ADHAN";
    private static final String PREFS = "sakinah_prayer_adhan";
    private static final String[] IDS = {"fajr", "dhuhr", "asr", "maghrib", "isha"};
    private static final int[] TIME_INDEX = {0, 2, 3, 4, 5};
    private static final int REQUEST_BASE = 5100;
    private static final int LEGACY_WINDOW_DAYS = 33;

    private PrayerAdhanScheduler() { }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void configure(Context c, boolean enabled, double lat, double lon) {
        boolean valid = validCoordinates(lat, lon);
        SharedPreferences p = prefs(c);
        boolean nextEnabled = enabled && valid;
        boolean wasEnabled = p.getBoolean("enabled", false);
        double oldLat = p.getFloat("lat", 999f), oldLon = p.getFloat("lon", 999f);
        if (wasEnabled == nextEnabled && (!nextEnabled ||
                (Math.abs(oldLat-lat) < 0.00001 && Math.abs(oldLon-lon) < 0.00001))) return;
        SharedPreferences.Editor e = p.edit().putBoolean("enabled", nextEnabled);
        if (nextEnabled) e.putFloat("lat",(float)lat).putFloat("lon",(float)lon);
        e.apply();
        if (nextEnabled) scheduleAll(c); else cancelAll(c);
    }

    static void restore(Context c) { restore(c,false); }

    static void restore(Context c,boolean force) {
        SharedPreferences p = prefs(c);
        if (!p.getBoolean("enabled", false)) return;
        String today = dateKey(Calendar.getInstance());
        String zone = TimeZone.getDefault().getID();
        boolean stale = force || !today.equals(p.getString("scheduled_day",""))
                || !zone.equals(p.getString("scheduled_zone",""));
        long now = System.currentTimeMillis();
        for (String id : IDS) if (p.getLong("next_"+id,0L) <= now) stale = true;
        if (stale) scheduleAll(c);
    }

    static boolean isEnabled(Context c) { return prefs(c).getBoolean("enabled", false); }

    private static boolean validCoordinates(double lat,double lon) {
        return Double.isFinite(lat) && Double.isFinite(lon)
                && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
    }

    static void scheduleAll(Context c) {
        SharedPreferences p = prefs(c);
        if (!p.getBoolean("enabled",false)) return;
        double lat=p.getFloat("lat",0f), lon=p.getFloat("lon",0f);
        if (!validCoordinates(lat,lon)) return;

        if (!p.getBoolean("legacy_queue_cleared",false)) {
            cancelLegacyAlarms(c);
            cancelOldWindow(c);
            p.edit().putBoolean("legacy_queue_cleared",true).apply();
        }
        for (String id : IDS) {
            cancelAt(c,id);
            scheduleNext(c,id);
        }
        p.edit().putString("scheduled_day",dateKey(Calendar.getInstance()))
                .putString("scheduled_zone",TimeZone.getDefault().getID()).apply();
    }

    static void scheduleNext(Context c,String id) {
        if (!isEnabled(c) || indexOf(id)<0) return;
        SharedPreferences p=prefs(c);
        double lat=p.getFloat("lat",0f), lon=p.getFloat("lon",0f);
        if (!validCoordinates(lat,lon)) return;
        Calendar now=Calendar.getInstance();
        Calendar day=(Calendar)now.clone();
        int[] times=PrayerTimes.forDate(day,lat,lon);
        long at=triggerMillis(day,times[TIME_INDEX[indexOf(id)]]);
        if (at<=now.getTimeInMillis()) {
            day.add(Calendar.DAY_OF_YEAR,1);
            times=PrayerTimes.forDate(day,lat,lon);
            at=triggerMillis(day,times[TIME_INDEX[indexOf(id)]]);
        }
        if (at>now.getTimeInMillis()) scheduleAt(c,id,at);
        p.edit().putString("scheduled_day",dateKey(now))
                .putString("scheduled_zone",TimeZone.getDefault().getID()).apply();
    }

    private static long triggerMillis(Calendar day,int minutes) {
        if (minutes<0 || minutes>=1440) return 0L;
        Calendar t=(Calendar)day.clone();
        t.set(Calendar.HOUR_OF_DAY,minutes/60);
        t.set(Calendar.MINUTE,minutes%60);
        t.set(Calendar.SECOND,0);
        t.set(Calendar.MILLISECOND,0);
        return t.getTimeInMillis();
    }

    private static String dateKey(Calendar d) {
        return String.format(Locale.US,"%04d%02d%02d",d.get(Calendar.YEAR),
                d.get(Calendar.MONTH)+1,d.get(Calendar.DAY_OF_MONTH));
    }

    private static Uri alarmUri(String id) { return Uri.parse("sakinah://prayer/"+id); }

    private static void scheduleAt(Context c,String id,long at) {
        int i=indexOf(id);
        if(i<0) return;
        Intent intent=new Intent(c,PrayerAdhanReceiver.class);
        intent.setAction(ACTION);
        intent.setData(alarmUri(id));
        intent.putExtra("prayerId",id);
        PendingIntent pi=PendingIntent.getBroadcast(c,REQUEST_BASE+i,intent,
                PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        AlarmManager alarms=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        if(alarms==null) return;

        boolean scheduled=false;
        try {
            if(Build.VERSION.SDK_INT>=31 && !alarms.canScheduleExactAlarms()) {
                if(Build.VERSION.SDK_INT>=23) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pi);
                else alarms.set(AlarmManager.RTC_WAKEUP,at,pi);
                scheduled=true;
            } else if(Build.VERSION.SDK_INT>=23) {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pi);
                scheduled=true;
            } else {
                alarms.setExact(AlarmManager.RTC_WAKEUP,at,pi);
                scheduled=true;
            }
        } catch(SecurityException ex) {
            try {
                if(Build.VERSION.SDK_INT>=23) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pi);
                else alarms.set(AlarmManager.RTC_WAKEUP,at,pi);
                scheduled=true;
            } catch(Exception ignored) { }
        } catch(Exception ignored) { }

        if(scheduled) prefs(c).edit().putLong("next_"+id,at).apply();
    }

    private static int indexOf(String id) {
        for(int i=0;i<IDS.length;i++) if(IDS[i].equals(id)) return i;
        return -1;
    }

    private static PendingIntent pending(Context c,String id,boolean create) {
        int i=indexOf(id); if(i<0) return null;
        Intent intent=new Intent(c,PrayerAdhanReceiver.class);
        intent.setAction(ACTION); intent.setData(alarmUri(id));
        return PendingIntent.getBroadcast(c,REQUEST_BASE+i,intent,
                PendingIntent.FLAG_IMMUTABLE|(create?PendingIntent.FLAG_UPDATE_CURRENT:PendingIntent.FLAG_NO_CREATE));
    }

    private static void cancelAt(Context c,String id) {
        PendingIntent pi=pending(c,id,false);
        if(pi!=null) {
            AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
            if(a!=null) a.cancel(pi);
            pi.cancel();
        }
        prefs(c).edit().remove("next_"+id).apply();
    }

    private static void cancelLegacyAlarms(Context c) {
        AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        for(int i=0;i<IDS.length;i++) {
            Intent intent=new Intent(c,PrayerAdhanReceiver.class);
            intent.setAction(ACTION);
            PendingIntent pi=PendingIntent.getBroadcast(c,REQUEST_BASE+i,intent,
                    PendingIntent.FLAG_NO_CREATE|PendingIntent.FLAG_IMMUTABLE);
            if(pi!=null) { if(a!=null)a.cancel(pi); pi.cancel(); }
        }
    }

    private static void cancelOldWindow(Context c) {
        Calendar day=Calendar.getInstance();
        day.set(Calendar.HOUR_OF_DAY,12); day.set(Calendar.MINUTE,0);
        day.set(Calendar.SECOND,0); day.set(Calendar.MILLISECOND,0);
        day.add(Calendar.DAY_OF_YEAR,-2);
        AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        for(int offset=0;offset<LEGACY_WINDOW_DAYS;offset++) {
            String key=dateKey(day);
            for(int i=0;i<IDS.length;i++) {
                Intent intent=new Intent(c,PrayerAdhanReceiver.class);
                intent.setAction(ACTION);
                intent.setData(Uri.parse("sakinah://prayer/"+IDS[i]+"/"+key));
                PendingIntent pi=PendingIntent.getBroadcast(c,REQUEST_BASE+i,intent,
                        PendingIntent.FLAG_NO_CREATE|PendingIntent.FLAG_IMMUTABLE);
                if(pi!=null) { if(a!=null)a.cancel(pi); pi.cancel(); }
            }
            day.add(Calendar.DAY_OF_YEAR,1);
        }
    }

    static void cancelAll(Context c) {
        cancelLegacyAlarms(c);
        cancelOldWindow(c);
        for(String id:IDS) cancelAt(c,id);
        prefs(c).edit().putBoolean("legacy_queue_cleared",true).apply();
    }
}