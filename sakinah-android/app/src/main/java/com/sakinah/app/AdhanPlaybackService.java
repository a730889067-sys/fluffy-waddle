package com.sakinah.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import java.io.File;

public class AdhanPlaybackService extends Service {
    static final String ACTION_PLAY="com.sakinah.app.PLAY_ADHAN";
    private static final String CHANNEL="sakinah_adhan";
    private static final int NOTIFICATION_ID=930;
    private MediaPlayer player;
    @Override public void onCreate(){super.onCreate();createChannel();}
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        startForeground(NOTIFICATION_ID,notification("الأذان","سكينة • حان وقت الصلاة",true));
        playLocalFile();return START_NOT_STICKY;
    }
    private void playLocalFile(){
        releasePlayer();File file=new File(getFilesDir(),"adhan.mp3");
        if(!file.exists()||file.length()<4096){
            stopForeground(true);stopSelf();showMissingFileNotice();return;
        }
        try{
            player=new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
            player.setWakeMode(this,android.os.PowerManager.PARTIAL_WAKE_LOCK);
            player.setOnCompletionListener(mp->{releasePlayer();stopForeground(true);stopSelf();});
            player.setOnErrorListener((mp,what,extra)->{releasePlayer();stopForeground(true);stopSelf();showMissingFileNotice();return true;});
            player.setDataSource(file.getAbsolutePath());player.prepare();player.start();
        }catch(Exception e){releasePlayer();stopForeground(true);stopSelf();showMissingFileNotice();}
    }
    private void createChannel(){
        if(Build.VERSION.SDK_INT>=26){
            NotificationManager nm=getSystemService(NotificationManager.class);
            if(nm!=null){NotificationChannel ch=new NotificationChannel(CHANNEL,"أذان سكينة",NotificationManager.IMPORTANCE_LOW);
                ch.setDescription("تشغيل الأذان عند دخول وقت الصلاة");ch.setSound(null,null);ch.enableVibration(false);nm.createNotificationChannel(ch);}
        }
    }
    private Notification notification(String title,String body,boolean ongoing){
        Intent open=new Intent(this,MainActivity.class);
        PendingIntent pi=PendingIntent.getActivity(this,931,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
        return b.setSmallIcon(R.drawable.ic_notification).setContentTitle(title).setContentText(body)
                .setColor(0xFFD7B36A).setContentIntent(pi).setOngoing(ongoing).setOnlyAlertOnce(true).build();
    }
    private void showMissingFileNotice(){
        NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
        if(nm!=null)nm.notify(932,notification("ملف الأذان غير محفوظ","افتح سكينة واختر ملف الأذان من الإعدادات",false));
    }
    private void releasePlayer(){if(player!=null){try{player.reset();player.release();}catch(Exception ignored){}player=null;}}
    @Override public void onDestroy(){releasePlayer();super.onDestroy();}
    @Override public IBinder onBind(Intent intent){return null;}
}
