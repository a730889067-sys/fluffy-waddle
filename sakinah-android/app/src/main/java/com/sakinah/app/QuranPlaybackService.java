package com.sakinah.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.SystemClock;

public class QuranPlaybackService extends Service {
    public static final String ACTION_PLAY = "com.sakinah.app.PLAY";
    public static final String ACTION_PAUSE = "com.sakinah.app.PAUSE";
    public static final String ACTION_RESUME = "com.sakinah.app.RESUME";
    public static final String ACTION_TOGGLE = "com.sakinah.app.TOGGLE";
    public static final String ACTION_STOP = "com.sakinah.app.STOP";
    public static final String ACTION_REPEAT = "com.sakinah.app.REPEAT";
    public static final String ACTION_NEXT = "com.sakinah.app.NEXT";
    public static final String ACTION_PREVIOUS = "com.sakinah.app.PREVIOUS";
    public static final String ACTION_VOLUME = "com.sakinah.app.VOLUME";
    private static final String CHANNEL = "sakinah_audio";
    private static final int NOTIFICATION_ID = 902;

    private MediaPlayer player;
    private MediaSession session;
    private String title = "تلاوة قرآنية";
    private String artist = "سكينة";
    private String source = "";
    private java.util.ArrayList<String> queueUrls = new java.util.ArrayList<>();
    private java.util.ArrayList<String> queueTitles = new java.util.ArrayList<>();
    private int queueIndex = 0;
    private float volume = 1.0f;
    private boolean repeat = false;
    private boolean prepared = false;

    @Override public void onCreate() {
        super.onCreate();
        createChannel();
        session = new MediaSession(this, "SakinahQuranPlayer");
        session.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS
                | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { resumePlayback(); }
            @Override public void onPause() { pausePlayback(); }
            @Override public void onStop() { stopPlayback(true); }
            @Override public void onSkipToNext() { skipTo(queueIndex + 1); }
            @Override public void onSkipToPrevious() { skipTo(queueIndex - 1); }
        });
        session.setActive(true);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) return START_NOT_STICKY;
        String action = intent.getAction();
        if (ACTION_PLAY.equals(action)) {
            title = intent.getStringExtra("title") == null ? "تلاوة قرآنية" : intent.getStringExtra("title");
            artist = intent.getStringExtra("artist") == null ? "سكينة" : intent.getStringExtra("artist");
            queueUrls = intent.getStringArrayListExtra("queueUrls");
            queueTitles = intent.getStringArrayListExtra("queueTitles");
            if (queueUrls == null) queueUrls = new java.util.ArrayList<>();
            if (queueTitles == null) queueTitles = new java.util.ArrayList<>();
            queueIndex = intent.getIntExtra("queueIndex", 0);
            if (!queueUrls.isEmpty()) {
                queueIndex = Math.max(0, Math.min(queueIndex, queueUrls.size() - 1));
                source = queueUrls.get(queueIndex);
                if (queueIndex < queueTitles.size()) title = queueTitles.get(queueIndex);
            } else {
                source = intent.getStringExtra("url") == null ? "" : intent.getStringExtra("url");
            }
            startForeground(NOTIFICATION_ID, buildNotification());
            preparePlayback();
        } else if (ACTION_PAUSE.equals(action)) {
            startForeground(NOTIFICATION_ID, buildNotification());
            pausePlayback();
        } else if (ACTION_RESUME.equals(action)) {
            startForeground(NOTIFICATION_ID, buildNotification());
            resumePlayback();
        } else if (ACTION_TOGGLE.equals(action)) {
            startForeground(NOTIFICATION_ID, buildNotification());
            if (player != null && player.isPlaying()) pausePlayback(); else resumePlayback();
        } else if (ACTION_REPEAT.equals(action)) {
            repeat = intent.getBooleanExtra("repeat", false);
            if (player != null) player.setLooping(repeat);
            updateNotification();
        } else if (ACTION_NEXT.equals(action)) {
            skipTo(queueIndex + 1);
        } else if (ACTION_PREVIOUS.equals(action)) {
            skipTo(queueIndex - 1);
        } else if (ACTION_VOLUME.equals(action)) {
            volume = Math.max(0f, Math.min(1f, intent.getFloatExtra("volume", 1f)));
            applyVolume();
        } else if (ACTION_STOP.equals(action)) {
            stopPlayback(true);
        }
        return START_NOT_STICKY;
    }

    private void preparePlayback() {
        releasePlayer();
        prepared = false;
        try {
            player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            player.setWakeMode(getApplicationContext(), android.os.PowerManager.PARTIAL_WAKE_LOCK);
            player.setLooping(repeat);
            player.setVolume(volume, volume);
            player.setOnPreparedListener(mp -> {
                prepared = true;
                if (session != null) {
                    session.setMetadata(new MediaMetadata.Builder()
                            .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                            .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
                            .putLong(MediaMetadata.METADATA_KEY_DURATION, mp.getDuration())
                            .build());
                }
                mp.start();
                updateState(PlaybackState.STATE_PLAYING);
                updateNotification();
            });
            player.setOnCompletionListener(mp -> {
                if (!repeat && queueIndex + 1 < queueUrls.size()) {
                    queueIndex++;
                    source = queueUrls.get(queueIndex);
                    if (queueIndex < queueTitles.size()) title = queueTitles.get(queueIndex);
                    preparePlayback();
                } else {
                    updateState(PlaybackState.STATE_STOPPED);
                    stopForeground(true);
                    stopSelf();
                }
            });
            player.setOnErrorListener((mp, what, extra) -> {
                updateState(PlaybackState.STATE_ERROR);
                stopForeground(true);
                stopSelf();
                return true;
            });
            player.setDataSource(this, Uri.parse(source));
            player.prepareAsync();
            updateState(PlaybackState.STATE_CONNECTING);
            updateNotification();
        } catch (Exception e) {
            stopForeground(true);
            stopSelf();
        }
    }

    private void skipTo(int index) {
        if (queueUrls == null || queueUrls.isEmpty()) return;
        if (index < 0 || index >= queueUrls.size()) return;
        queueIndex = index;
        source = queueUrls.get(queueIndex);
        if (queueIndex < queueTitles.size()) title = queueTitles.get(queueIndex);
        startForeground(NOTIFICATION_ID, buildNotification());
        preparePlayback();
    }

    private void applyVolume() {
        if (player != null) {
            try { player.setVolume(volume, volume); } catch (Exception ignored) { }
        }
    }

    private void resumePlayback() {
        if (player != null && prepared) {
            try { player.start(); updateState(PlaybackState.STATE_PLAYING); updateNotification(); }
            catch (IllegalStateException ignored) { }
        }
    }

    private void pausePlayback() {
        if (player != null && prepared && player.isPlaying()) {
            player.pause();
            updateState(PlaybackState.STATE_PAUSED);
            updateNotification();
        }
    }

    private void stopPlayback(boolean stopService) {
        releasePlayer();
        updateState(PlaybackState.STATE_STOPPED);
        if (session != null) session.setActive(false);
        stopForeground(true);
        if (stopService) stopSelf();
    }

    private void releasePlayer() {
        if (player != null) {
            try { player.reset(); player.release(); } catch (Exception ignored) { }
            player = null;
        }
        prepared = false;
    }

    private void updateState(int state) {
        if (session == null) return;
        long position = 0;
        if (player != null && prepared) {
            try { position = player.getCurrentPosition(); } catch (Exception ignored) { }
        }
        long actions = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE
                | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP
                | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS;
        session.setPlaybackState(new PlaybackState.Builder()
                .setActions(actions)
                .setState(state, position, state == PlaybackState.STATE_PLAYING ? 1f : 0f,
                        SystemClock.elapsedRealtime()).build());
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) {
                NotificationChannel c = new NotificationChannel(CHANNEL, "تلاوات سكينة",
                        NotificationManager.IMPORTANCE_LOW);
                c.setDescription("تشغيل التلاوات القرآنية في الخلفية");
                c.setSound(null, null);
                c.enableVibration(false);
                nm.createNotificationChannel(c);
            }
        }
    }

    private PendingIntent serviceIntent(String action, int code) {
        Intent i = new Intent(this, QuranPlaybackService.class).setAction(action);
        return PendingIntent.getService(this, code, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification buildNotification() {
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent content = PendingIntent.getActivity(this, 903, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        boolean playing = player != null && prepared && player.isPlaying();
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        b.setSmallIcon(R.drawable.ic_notification)
                .setContentTitle(title)
                .setContentText(artist + " · سكينة")
                .setSubText("مشغل التلاوات")
                .setColor(0xFFD7B36A)
                .setContentIntent(content)
                .setOngoing(playing)
                .setOnlyAlertOnce(true)
                .addAction(new Notification.Action.Builder(
                        playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                        playing ? "إيقاف مؤقت" : "استئناف",
                        serviceIntent(ACTION_TOGGLE, 904)).build())
                .addAction(new Notification.Action.Builder(
                        android.R.drawable.ic_media_previous, "السابق",
                        serviceIntent(ACTION_PREVIOUS, 907)).build())
                .addAction(new Notification.Action.Builder(
                        android.R.drawable.ic_media_next, "التالي",
                        serviceIntent(ACTION_NEXT, 906)).build())
                .addAction(new Notification.Action.Builder(
                        android.R.drawable.ic_menu_close_clear_cancel, "إيقاف",
                        serviceIntent(ACTION_STOP, 905)).build());
        if (Build.VERSION.SDK_INT >= 21) {
            b.setStyle(new Notification.MediaStyle()
                    .setMediaSession(session.getSessionToken())
                    .setShowActionsInCompactView(0, 1, 2));
        }
        return b.build();
    }

    private void updateNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(NOTIFICATION_ID, buildNotification());
    }

    @Override public void onDestroy() {
        releasePlayer();
        if (session != null) { session.setActive(false); session.release(); session = null; }
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
