package com.mutaqin.app;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
public class StudyReminderReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context,Intent intent){
        String task=context.getSharedPreferences("mutaqin_study_reminder",Context.MODE_PRIVATE).getString("task","مذاكرة درس اليوم");
        StudyReminderScheduler.showNotification(context);
        MainActivity active=MainActivity.activeActivity;
        if(active!=null)active.showStudyReminderInApp(task);
        StudyReminderScheduler.scheduleNext(context);
    }
}
