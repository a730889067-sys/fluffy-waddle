package com.sakinah.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

public class IntervalReminderReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context,Intent intent){
        if(!IntervalReminderScheduler.isEnabled(context))return;
        String body=IntervalReminderScheduler.nextBody(context);
        boolean salawat=IntervalReminderScheduler.lastIsSalawat(context);
        boolean vibration=IntervalReminderScheduler.vibrationEnabled(context);
        IntervalReminderScheduler.scheduleNext(context);
        Intent notification=new Intent(context,ReminderReceiver.class);
        notification.setAction(ReminderReceiver.ACTION_SHOW);
        notification.putExtra("notificationId",9361);
        notification.putExtra("title","تذكير بذكر الله");
        notification.putExtra("body",body);
        notification.putExtra("sound",false);
        notification.putExtra("vibration",vibration);
        context.sendBroadcast(notification);
        if(!ReminderReceiver.isQuietNow(context)){
            Intent voice=new Intent(context,DhikrAudioPlaybackService.class);
            voice.putExtra("salawat",salawat);
            try{if(Build.VERSION.SDK_INT>=26)context.startForegroundService(voice);else context.startService(voice);}
            catch(Exception e){
                BroadcastReceiver.PendingResult pending=goAsync();
                DhikrSpeech.speakFromReceiver(context,body,pending);
            }
        }
    }
}