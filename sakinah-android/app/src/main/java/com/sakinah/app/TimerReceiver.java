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

public class TimerReceiver extends BroadcastReceiver {
    private static final String CHANNEL = "sakinah_focus";
    @Override public void onReceive(Context context, Intent intent) {
        context.getSharedPreferences("sakinah_focus_timer", Context.MODE_PRIVATE).edit().remove("end_at").apply();
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel c = new NotificationChannel(CHANNEL, "جلسات التركيز في سكينة", NotificationManager.IMPORTANCE_DEFAULT);
            c.setDescription("تنبيه عند انتهاء جلسة التركيز");
            c.setLightColor(Color.parseColor("#D7B36A"));
            nm.createNotificationChannel(c);
        }
        Intent open = new Intent(context, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(context, 992, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(context, CHANNEL) : new Notification.Builder(context);
        nm.notify(992, b.setSmallIcon(R.drawable.ic_notification)
                .setContentTitle("انتهت جلسة التركيز")
                .setContentText("أحسنت. خذ استراحة قصيرة ثم تابع وردك.")
                .setColor(Color.parseColor("#D7B36A"))
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build());
    }
}
