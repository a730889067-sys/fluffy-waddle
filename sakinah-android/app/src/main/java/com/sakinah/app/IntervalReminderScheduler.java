package com.sakinah.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;

public final class IntervalReminderScheduler {
    private static final String PREFS="sakinah_interval_reminders";
    private static final String ACTION_TRIGGER="com.sakinah.app.DHIKR_INTERVAL_TRIGGER";
    private static final int REQUEST_CODE=9361;
    private static final String DATA="sakinah://interval/dhikr";
    private static final String KEY_ENABLED="enabled", KEY_MINUTES="minutes", KEY_TYPE="type";
    private static final String KEY_SOUND="sound", KEY_VIBRATION="vibration";
    private static final String KEY_NEXT_AT="next_at", KEY_MIXED_NEXT="mixed_next", KEY_LAST_SALAWAT="last_salawat";
    private IntervalReminderScheduler() { }
    static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREFS,Context.MODE_PRIVATE);}
    static void configure(Context c,int minutes,String type,boolean sound,boolean vibration){
        int m=(minutes==15||minutes==20||minutes==30||minutes==60)?minutes:10;
        String t=("tasbih".equals(type)||"salawat".equals(type))?type:"mixed";
        SharedPreferences p=prefs(c);
        if(p.getBoolean(KEY_ENABLED,false)&&p.getInt(KEY_MINUTES,10)==m&&
                t.equals(p.getString(KEY_TYPE,"mixed"))&&p.getBoolean(KEY_VIBRATION,true)==vibration) return;
        p.edit().putBoolean(KEY_ENABLED,true).putInt(KEY_MINUTES,m).putString(KEY_TYPE,t)
                .putBoolean(KEY_SOUND,false).putBoolean(KEY_VIBRATION,vibration).putInt(KEY_MIXED_NEXT,0).apply();
        scheduleNext(c);
    }
    static boolean isEnabled(Context c){return prefs(c).getBoolean(KEY_ENABLED,false);}
    static boolean vibrationEnabled(Context c){return prefs(c).getBoolean(KEY_VIBRATION,true);}
    static void cancel(Context c){
        prefs(c).edit().putBoolean(KEY_ENABLED,false).remove(KEY_NEXT_AT).apply();
        PendingIntent pi=pending(c,false); AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
        if(pi!=null){if(a!=null)a.cancel(pi);pi.cancel();}
    }
    static void restore(Context c){
        SharedPreferences p=prefs(c); if(!p.getBoolean(KEY_ENABLED,false))return;
        long next=p.getLong(KEY_NEXT_AT,0L);
        if(next>System.currentTimeMillis()+1000L) scheduleAt(c,next); else scheduleNext(c);
    }
    static void scheduleNext(Context c){
        if(!isEnabled(c))return;
        int minutes=Math.max(10,Math.min(60,prefs(c).getInt(KEY_MINUTES,10)));
        scheduleAt(c,System.currentTimeMillis()+minutes*60_000L);
    }
    static String nextBody(Context c){
        boolean salawat=nextIsSalawat(c);
        return salawat?"صَلِّ عَلَى النَّبِيِّ. اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى مُحَمَّدٍ."
                :"سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.";
    }
    static boolean nextIsSalawat(Context c){
        SharedPreferences p=prefs(c); String type=p.getString(KEY_TYPE,"mixed"); boolean salawat;
        if("salawat".equals(type))salawat=true;
        else if("tasbih".equals(type))salawat=false;
        else {salawat=p.getInt(KEY_MIXED_NEXT,0)==1;p.edit().putInt(KEY_MIXED_NEXT,salawat?0:1).apply();}
        p.edit().putBoolean(KEY_LAST_SALAWAT,salawat).apply();
        return salawat;
    }
    static boolean lastIsSalawat(Context c){return prefs(c).getBoolean(KEY_LAST_SALAWAT,false);}
    private static void scheduleAt(Context c,long at){
        AlarmManager a=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE); if(a==null)return;
        PendingIntent pi=pending(c,true); if(pi==null)return;
        prefs(c).edit().putLong(KEY_NEXT_AT,at).apply(); a.cancel(pi);
        try{
            if(Build.VERSION.SDK_INT>=23){
                if(Build.VERSION.SDK_INT<31||a.canScheduleExactAlarms()){
                    try{a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pi);return;}catch(SecurityException ignored){}
                }
                a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pi);
            }else a.setExact(AlarmManager.RTC_WAKEUP,at,pi);
        }catch(Exception ignored){}
    }
    private static PendingIntent pending(Context c,boolean create){
        Intent i=new Intent(c,IntervalReminderReceiver.class);i.setAction(ACTION_TRIGGER);i.setData(Uri.parse(DATA));
        return PendingIntent.getBroadcast(c,REQUEST_CODE,i,PendingIntent.FLAG_IMMUTABLE|
                (create?PendingIntent.FLAG_UPDATE_CURRENT:PendingIntent.FLAG_NO_CREATE));
    }
}