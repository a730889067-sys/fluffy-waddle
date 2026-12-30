package com.sakinah.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;

import java.util.Calendar;

public class ReminderReceiver extends BroadcastReceiver {
    public static final String ACTION_SHOW = "com.sakinah.app.REMINDER_SHOW";
    public static final String ACTION_SNOOZE = "com.sakinah.app.REMINDER_SNOOZE";
    public static final String ACTION_DISMISS = "com.sakinah.app.REMINDER_DISMISS";

    @Override public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (ACTION_SHOW.equals(action)) {
            String reminderId = intent.getStringExtra("reminderId");
            if (reminderId != null) ReminderScheduler.refresh(context, reminderId);
        }
        int id = intent.getIntExtra("notificationId", 1);
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;

        if (ACTION_DISMISS.equals(action)) {
            manager.cancel(id);
            return;
        }
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        boolean sound = intent.getBooleanExtra("sound", true);
        boolean vibration = intent.getBooleanExtra("vibration", true);

        if (ACTION_SNOOZE.equals(action)) {
            manager.cancel(id);
            ReminderScheduler.scheduleSnooze(context,
                    title == null ? "سكينة" : title,
                    body == null ? "حان وقت وردك من الأذكار" : body,
                    sound, vibration);
            return;
        }
        if (!ACTION_SHOW.equals(action) || isQuietNow(context)) return;

        String channelId = "sakinah_v2_" + (sound ? "s" : "n") + (vibration ? "v" : "n");
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(channelId, "سكينة | الأذكار والصلاة",
                    NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("تنبيهات أذكار الصباح والمساء ومواقيت الصلاة");
            channel.enableVibration(vibration);
            channel.setVibrationPattern(vibration ? new long[]{0, 120, 70, 120} : new long[]{0});
            channel.setLightColor(Color.parseColor("#D7B36A"));
            channel.setSound(sound ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION) : null,
                    sound ? new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build() : null);
            manager.createNotificationChannel(channel);
        }

        Intent open = new Intent(context, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(context, id + 700,
                open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent snooze = new Intent(context, ReminderReceiver.class);
        snooze.setAction(ACTION_SNOOZE);
        snooze.putExtra("notificationId", id);
        snooze.putExtra("title", title);
        snooze.putExtra("body", body);
        snooze.putExtra("sound", sound);
        snooze.putExtra("vibration", vibration);
        PendingIntent snoozeIntent = PendingIntent.getBroadcast(context, id + 800,
                snooze, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent dismiss = new Intent(context, ReminderReceiver.class);
        dismiss.setAction(ACTION_DISMISS);
        dismiss.putExtra("notificationId", id);
        PendingIntent dismissIntent = PendingIntent.getBroadcast(context, id + 900,
                dismiss, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(context, channelId) : new Notification.Builder(context);
        String safeTitle = title == null ? "سكينة" : title;
        String safeBody = body == null ? "حان وقت وردك من الأذكار" : body;
        Notification.BigTextStyle style = new Notification.BigTextStyle()
                .bigText(safeBody)
                .setBigContentTitle(safeTitle)
                .setSummaryText("سكينة • وردك اليومي");
        Notification notification = builder
                .setSmallIcon(R.drawable.ic_notification)
                .setContentTitle(safeTitle)
                .setContentText(safeBody)
                .setTicker(safeTitle + " — " + safeBody)
                .setStyle(style)
                .setSubText("سكينة • ذكر يطمئن به القلب")
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setShowWhen(true)
                .setColor(Color.parseColor("#D7B36A"))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setPriority(Notification.PRIORITY_DEFAULT)
                .setAutoCancel(true)
                .setContentIntent(contentIntent)
                .addAction(android.R.drawable.ic_popup_reminder, "تذكير بعد ١٠ دقائق", snoozeIntent)
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, "إغلاق", dismissIntent)
                .build();
        if (Build.VERSION.SDK_INT < 26) {
            notification.defaults = (sound ? Notification.DEFAULT_SOUND : 0)
                    | (vibration ? Notification.DEFAULT_VIBRATE : 0);
        }
        manager.notify(id, notification);
    }

    static boolean isQuietNow(Context context) {
        android.content.SharedPreferences p = ReminderScheduler.prefs(context);
        if (!p.getBoolean("quiet_enabled", false)) return false;
        String start = p.getString("quiet_start", "22:00");
        String end = p.getString("quiet_end", "07:00");
        int sh = parsePart(start, 0), sm = parsePart(start, 1);
        int eh = parsePart(end, 0), em = parsePart(end, 1);
        Calendar c = Calendar.getInstance();
        int now = c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE);
        int from = sh * 60 + sm, to = eh * 60 + em;
        if (from == to) return true;
        return from < to ? now >= from && now < to : now >= from || now < to;
    }

    private static int parsePart(String time, int part) {
        try { return Integer.parseInt(time.split(":")[part]); }
        catch (Exception e) { return part == 0 ? 22 : 0; }
    }
}
