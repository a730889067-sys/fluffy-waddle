package com.mutaqin.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import java.util.Calendar;

public final class StudyReminderScheduler {
    private static final String PREFS="mutaqin_study_reminder";
    private static final String CHANNEL="mutaqin_study_reminder_v2";
    private static final int REQUEST_ID=7308;
    private StudyReminderScheduler(){}

    public static void schedule(Context context,String time,String task){
        if(time==null||!time.matches("([01]\\\\d|2[0-3]):[0-5]\\\\d")) return;
        SharedPreferences p=context.getSharedPreferences(PREFS,Context.MODE_PRIVATE);
        p.edit().putBoolean("enabled",true).putString("time",time)
            .putString("task",task==null||task.trim().isEmpty()?"مذاكرة درس اليوم":task.trim()).apply();
        scheduleNext(context);
    }

    public static void cancel(Context context){
        SharedPreferences p=context.getSharedPreferences(PREFS,Context.MODE_PRIVATE);
        p.edit().putBoolean("enabled",false).apply();
        AlarmManager alarm=(AlarmManager)context.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi=pendingIntent(context);
        alarm.cancel(pi);pi.cancel();
    }

    public static void scheduleNext(Context context){
        SharedPreferences p=context.getSharedPreferences(PREFS,Context.MODE_PRIVATE);
        if(!p.getBoolean("enabled",false)) return;
        String time=p.getString("time","19:00");
        String[] parts=time.split(":");
        Calendar at=Calendar.getInstance();
        at.set(Calendar.HOUR_OF_DAY,Integer.parseInt(parts[0]));
        at.set(Calendar.MINUTE,Integer.parseInt(parts[1]));
        at.set(Calendar.SECOND,0);at.set(Calendar.MILLISECOND,0);
        if(!at.after(Calendar.getInstance())) at.add(Calendar.DAY_OF_YEAR,1);
        AlarmManager alarm=(AlarmManager)context.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi=pendingIntent(context);
        if(Build.VERSION.SDK_INT>=31 && alarm.canScheduleExactAlarms()){
            alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at.getTimeInMillis(),pi);
        }else{
            alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at.getTimeInMillis(),pi);
        }
    }

    private static PendingIntent pendingIntent(Context context){
        Intent i=new Intent(context,StudyReminderReceiver.class);
        i.setAction("com.mutaqin.app.STUDY_REMINDER");
        int flags=PendingIntent.FLAG_UPDATE_CURRENT;
        if(Build.VERSION.SDK_INT>=23)flags|=PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(context,REQUEST_ID,i,flags);
    }

    public static void showNotification(Context context){
        NotificationManager manager=(NotificationManager)context.getSystemService(Context.NOTIFICATION_SERVICE);
        if(Build.VERSION.SDK_INT>=26){
            NotificationChannel channel=new NotificationChannel(CHANNEL,"تذكيرات المذاكرة",NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("تذكيرات بمواعيد المذاكرة التي يحددها الطالب.");
            channel.setShowBadge(true);
            manager.createNotificationChannel(channel);
        }
        SharedPreferences p=context.getSharedPreferences(PREFS,Context.MODE_PRIVATE);
        String task=p.getString("task","مذاكرة درس اليوم");
        Intent open=new Intent(context,MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags=PendingIntent.FLAG_UPDATE_CURRENT;
        if(Build.VERSION.SDK_INT>=23)flags|=PendingIntent.FLAG_IMMUTABLE;
        PendingIntent content=PendingIntent.getActivity(context,REQUEST_ID,open,flags);
        Notification.Builder builder=Build.VERSION.SDK_INT>=26
            ?new Notification.Builder(context,CHANNEL):new Notification.Builder(context);
        builder.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("حان وقت المذاكرة")
            .setContentText(task)
            .setStyle(new Notification.BigTextStyle().bigText(task))
            .setAutoCancel(true)
            .setContentIntent(content);
        if(Build.VERSION.SDK_INT<26)builder.setPriority(Notification.PRIORITY_DEFAULT)
            .setSound(Settings.System.DEFAULT_NOTIFICATION_URI);
        if(Build.VERSION.SDK_INT>=33 && context.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED)return;
        manager.notify(REQUEST_ID,builder.build());
    }
}
