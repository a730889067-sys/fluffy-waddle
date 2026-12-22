package com.sakinah.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;

public class ReminderReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "sakinah_reminders";
    @Override public void onReceive(Context context, Intent intent) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "تذكيرات سكينة", NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("تذكيرات الأذكار اليومية");
            channel.enableVibration(true);
            channel.setLightColor(Color.parseColor("#D7B36A"));
            manager.createNotificationChannel(channel);
        }
        Intent open = new Intent(context, MainActivity.class);
        PendingIntent contentIntent = PendingIntent.getActivity(context, 700, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(context, CHANNEL_ID)
                : new Notification.Builder(context);
        Notification notification = builder
                .setSmallIcon(R.drawable.ic_notification)
                .setContentTitle(title == null ? "سكينة" : title)
                .setContentText(body == null ? "حان وقت وردك من الأذكار" : body)
                .setColor(Color.parseColor("#D7B36A"))
                .setAutoCancel(true)
                .setContentIntent(contentIntent)
                .build();
        int id = intent.getIntExtra("notificationId", 1);
        manager.notify(id, notification);
    }
}
