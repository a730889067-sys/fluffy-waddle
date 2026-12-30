package com.sakinah.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;

public class DhikrAudioPlaybackService extends Service {
    private static final String CHANNEL="sakinah_dhikr_voice";
    private MediaPlayer player;
    @Override public void onCreate(){
        super.onCreate();
        if(Build.VERSION.SDK_INT>=26){
            NotificationManager nm=getSystemService(NotificationManager.class);
            if(nm!=null)nm.createNotificationChannel(new NotificationChannel(CHANNEL,"صوت الذكر",NotificationManager.IMPORTANCE_LOW));
        }
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
        b.setSmallIcon(R.drawable.ic_notification).setContentTitle("سكينة").setContentText("تذكير بذكر الله")
                .setOngoing(true).setOnlyAlertOnce(true);
        startForeground(9362,b.build());
        release();
        try{
            int resource=intent!=null&&intent.getBooleanExtra("salawat",false)?R.raw.salawat:R.raw.tasbih;
            player=MediaPlayer.create(this,resource);
            if(player==null)throw new IllegalStateException("Audio unavailable");
            player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
            player.setOnCompletionListener(mp->{release();stopForeground(true);stopSelf();});
            player.setOnErrorListener((mp,what,extra)->{release();stopForeground(true);stopSelf();return true;});
            player.start();
        }catch(Exception e){release();stopForeground(true);stopSelf();}
        return START_NOT_STICKY;
    }
    private void release(){if(player!=null){try{player.reset();player.release();}catch(Exception ignored){}player=null;}}
    @Override public void onDestroy(){release();stopForeground(true);super.onDestroy();}
    @Override public IBinder onBind(Intent intent){return null;}
}