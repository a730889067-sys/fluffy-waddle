package com.mutaqin.app;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
public class StudyReminderReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context,Intent intent){
        StudyReminderScheduler.showNotification(context);
        StudyReminderScheduler.scheduleNext(context);
    }
}
