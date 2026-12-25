package com.sakinah.app;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
public class PrayerAdhanReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c,Intent intent){
        if(intent==null||!PrayerAdhanScheduler.isEnabled(c))return;
        String id=intent.getStringExtra("prayerId");if(id==null)return;
        Intent play=new Intent(c,AdhanPlaybackService.class).setAction(AdhanPlaybackService.ACTION_PLAY);
        play.putExtra("prayerId",id);
        try{if(Build.VERSION.SDK_INT>=26)c.startForegroundService(play);else c.startService(play);}catch(Exception ignored){}
        PrayerAdhanScheduler.scheduleNext(c,id);
    }
}
