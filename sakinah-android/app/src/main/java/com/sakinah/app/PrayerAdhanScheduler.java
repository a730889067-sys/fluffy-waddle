package com.sakinah.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.util.Calendar;

final class PrayerAdhanScheduler {
    private static final String PREFS="sakinah_prayer_adhan";
    private static final String[] IDS={"fajr","dhuhr","asr","maghrib","isha"};
    private static final int[] TIME_INDEX={0,2,3,4,5};
    private PrayerAdhanScheduler() {}
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREFS,Context.MODE_PRIVATE);}
    static void configure(Context c,boolean enabled,double lat,double lon){
        SharedPreferences.Editor e=prefs(c).edit().putBoolean("enabled",enabled);
        if(enabled)e.putFloat("lat",(float)lat).putFloat("lon",(float)lon);
        e.apply();
        if(enabled)scheduleAll(c);else cancelAll(c);
    }
    static void restore(Context c){if(prefs(c).getBoolean("enabled",false))scheduleAll(c);}
    static boolean isEnabled(Context c){return prefs(c).getBoolean("enabled",false);}
    static void scheduleAll(Context c){
        SharedPreferences p=prefs(c);if(!p.getBoolean("enabled",false))return;
        double lat=p.getFloat("lat",0f),lon=p.getFloat("lon",0f);
        if(Math.abs(lat)<0.01||Math.abs(lon)<0.01)return;
        Calendar now=Calendar.getInstance();
        int[] today=PrayerTimes.forDate(now,lat,lon);
        for(int i=0;i<IDS.length;i++){
            int minutes=today[TIME_INDEX[i]];
            Calendar next=(Calendar)now.clone();
            next.set(Calendar.HOUR_OF_DAY,minutes/60);next.set(Calendar.MINUTE,minutes%60);
            next.set(Calendar.SECOND,0);next.set(Calendar.MILLISECOND,0);
            if(!next.after(now)){
                next.add(Calendar.DAY_OF_YEAR,1);
                int[] tomorrow=PrayerTimes.forDate(next,lat,lon);
                minutes=tomorrow[TIME_INDEX[i]];
                next.set(Calendar.HOUR_OF_DAY,minutes/60);next.set(Calendar.MINUTE,minutes%60);
                next.set(Calendar.SECOND,0);next.set(Calendar.MILLISECOND,0);
            }
            scheduleAt(c,IDS[i],next.getTimeInMillis());
        }
    }
    static void scheduleNext(Context c,String id){
        SharedPreferences p=prefs(c);if(!p.getBoolean("enabled",false))return;
        int i=indexOf(id);if(i<0)return;
        double lat=p.getFloat("lat",0f),lon=p.getFloat("lon",0f);
        Calendar next=Calendar.getInstance();next.add(Calendar.DAY_OF_YEAR,1);
        int[] times=PrayerTimes.forDate(next,lat,lon);int m=times[TIME_INDEX[i]];
        next.set(Calendar.HOUR_OF_DAY,m/60);next.set(Calendar.MINUTE,m%60);
        next.set(Calendar.SECOND,0);next.set(Calendar.MILLISECOND,0);
        scheduleAt(c,id,next.getTimeInMillis());
    }
    private static int indexOf(String id){for(int i=0;i<IDS.length;i++)if(IDS[i].equals(id))return i;return -1;}
    private static void scheduleAt(Context c,String id,long at){
        int index=indexOf(id);if(index<0)return;
        Intent intent=new Intent(c,PrayerAdhanReceiver.class);
        intent.setAction("com.sakinah.app.PRAYER_ADHAN");intent.putExtra("prayerId",id);
        PendingIntent pi=PendingIntent.getBroadcast(c,5100+index,intent,
                PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        AlarmManager alarms=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);if(alarms==null)return;
        try{
            if(Build.VERSION.SDK_INT>=31&&!alarms.canScheduleExactAlarms()){
                if(Build.VERSION.SDK_INT>=23)alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pi);
                else alarms.set(AlarmManager.RTC_WAKEUP,at,pi);
            }else if(Build.VERSION.SDK_INT>=23)alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pi);
            else alarms.setExact(AlarmManager.RTC_WAKEUP,at,pi);
        }catch(SecurityException e){
            if(Build.VERSION.SDK_INT>=23)alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pi);
            else alarms.set(AlarmManager.RTC_WAKEUP,at,pi);
        }
    }
    static void cancelAll(Context c){
        AlarmManager alarms=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        for(int i=0;i<IDS.length;i++){
            Intent intent=new Intent(c,PrayerAdhanReceiver.class);intent.setAction("com.sakinah.app.PRAYER_ADHAN");
            PendingIntent pi=PendingIntent.getBroadcast(c,5100+i,intent,
                    PendingIntent.FLAG_NO_CREATE|PendingIntent.FLAG_IMMUTABLE);
            if(pi!=null){if(alarms!=null)alarms.cancel(pi);pi.cancel();}
        }
    }
}
