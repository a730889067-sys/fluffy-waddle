package com.sakinah.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;

public class AdhanPlaybackService extends Service {
    static final String ACTION_PLAY = "com.sakinah.app.PLAY_ADHAN";
    private static final String CHANNEL = "sakinah_adhan_v2";
    private static final int NOTIFICATION_ID = 930;
    private MediaPlayer player;

    @Override public void onCreate() {
        super.onCreate();
        createChannel();
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        String prayerName = intent == null ? null : intent.getStringExtra("prayerName");
        String title = prayerName == null || prayerName.trim().isEmpty()
                ? "تجربة الأذان" : "حان الآن موعد صلاة " + prayerName;
        startForeground(NOTIFICATION_ID,
                notification(title, "اضغط «تخطي الأذان» لإيقاف الصوت", true));
        playBundledAdhan();
        return START_NOT_STICKY;
    }

    private void playBundledAdhan() {
        releasePlayer();
        AssetFileDescriptor audio = null;
        try {
            audio = getResources().openRawResourceFd(R.raw.adhan);
            if (audio == null) throw new IllegalStateException("Bundled adhan is missing");
            player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build());
            player.setWakeMode(this, android.os.PowerManager.PARTIAL_WAKE_LOCK);
            player.setOnCompletionListener(mp -> {
                releasePlayer();
                stopForeground(true);
                stopSelf();
            });
            player.setOnErrorListener((mp, what, extra) -> {
                releasePlayer();
                stopForeground(true);
                stopSelf();
                showPlaybackError();
                return true;
            });
            player.setDataSource(audio.getFileDescriptor(), audio.getStartOffset(), audio.getLength());
            audio.close();
            audio = null;
            player.prepare();
            player.start();
        } catch (Exception e) {
            if (audio != null) {
                try { audio.close(); } catch (Exception ignored) { }
            }
            releasePlayer();
            stopForeground(true);
            stopSelf();
            showPlaybackError();
        }
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) {
                NotificationChannel ch = new NotificationChannel(CHANNEL, "أذان سكينة",
                        NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("إشعار وقت الصلاة مع زر تخطي الأذان");
                ch.setSound(null, null);
                ch.enableVibration(false);
                nm.createNotificationChannel(ch);
            }
        }
    }

    private Notification notification(String title, String body, boolean ongoing) {
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(this, 931, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        b.setSmallIcon(R.drawable.ic_notification).setContentTitle(title)
                .setContentText(body).setColor(0xFFD7B36A).setContentIntent(pi)
                .setCategory(Notification.CATEGORY_ALARM)
                .setOngoing(ongoing).setOnlyAlertOnce(true);
        if (ongoing) {
            Intent skip = new Intent(this, AdhanStopReceiver.class);
            PendingIntent skipIntent = PendingIntent.getBroadcast(this, 934, skip,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            b.addAction(android.R.drawable.ic_media_pause, "تخطي الأذان", skipIntent);
        }
        return b.build();
    }

    private void showPlaybackError() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(932, notification("تعذر تشغيل الأذان",
                "افتح سكينة ثم جرّب تشغيل الأذان مرة أخرى", false));
    }

    private void releasePlayer() {
        if (player != null) {
            try { player.reset(); player.release(); } catch (Exception ignored) { }
            player = null;
        }
    }

    @Override public void onDestroy() {
        releasePlayer();
        stopForeground(true);
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
