package com.sakinah.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.DownloadManager;
import android.content.Context;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Looper;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Calendar;

public class MainActivity extends Activity {
    private WebView webView;
    private TextToSpeech dhikrTts;
    private volatile boolean offlineArabicSpeechReady = false;
    private String currentDhikrSpeech = "";
    private String pendingBackup = null;
    private String pendingExport = null;
    private static final int SAVE_EXPORT = 45;
    private static final int REQUEST_NOTIFICATIONS = 41;
    private static final int REQUEST_LOCATION = 42;
    private static final int CREATE_BACKUP = 43;
    private static final int OPEN_BACKUP = 44;

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        initializeOfflineDhikrSpeech();
        getWindow().setStatusBarColor(android.graphics.Color.rgb(7,18,37));
        getWindow().setNavigationBarColor(android.graphics.Color.rgb(7,18,37));
        webView = new WebView(this);
        webView.setBackgroundColor(android.graphics.Color.rgb(7,18,37));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setAllowFileAccess(true);
        webView.getSettings().setAllowFileAccessFromFileURLs(true);
        webView.getSettings().setAllowUniversalAccessFromFileURLs(false);
        webView.getSettings().setAllowContentAccess(false);
        webView.getSettings().setDefaultTextEncodingName("UTF-8");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient());
        webView.addJavascriptInterface(new SakinahBridge(), "SakinahNative");
        setContentView(webView);
        webView.loadUrl("file:///android_asset/index.html");
    }

    private void initializeOfflineDhikrSpeech() {
        try {
            dhikrTts = new TextToSpeech(getApplicationContext(), status -> {
                boolean ready = false;
                try {
                    if (status == TextToSpeech.SUCCESS && dhikrTts != null) {
                        Voice voice = DhikrSpeech.findOfflineArabicVoice(dhikrTts);
                        if (voice != null && dhikrTts.setVoice(voice) == TextToSpeech.SUCCESS) {
                            dhikrTts.setSpeechRate(0.90f);
                            dhikrTts.setPitch(1.0f);
                            ready = true;
                        }
                    }
                } catch (Exception ignored) { }
                offlineArabicSpeechReady = ready;
                if (ready && dhikrTts != null) {
                    dhikrTts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override public void onStart(String utteranceId) {
                            callJs("window.onSpeechState && window.onSpeechState(true)");
                        }
                        @Override public void onDone(String utteranceId) {
                            currentDhikrSpeech = "";
                            callJs("window.onSpeechState && window.onSpeechState(false)");
                        }
                        @Override public void onError(String utteranceId) {
                            currentDhikrSpeech = "";
                            callJs("window.onSpeechUnavailable && window.onSpeechUnavailable()");
                        }
                    });
                }
                callJs("window.onSpeechEngineReady && window.onSpeechEngineReady(" + ready + ")");
            });
        } catch (Exception e) {
            offlineArabicSpeechReady = false;
        }
    }

    private void callJs(String script) {
        runOnUiThread(() -> { if (webView != null) webView.evaluateJavascript(script, null); });
    }

    private boolean isUsableLocation(Location location, long now, long maxAgeMillis) {
        if (location == null) return false;
        long age = now - location.getTime();
        if (age < 0 || age > maxAgeMillis) return false;
        return !location.hasAccuracy() || location.getAccuracy() <= 20000.0f;
    }

    private void deliverLocation() {
        try {
            LocationManager lm = (LocationManager) getSystemService(LOCATION_SERVICE);
            if (lm == null) {
                callJs("window.onNativeLocationError('تعذر الوصول إلى خدمة الموقع')");
                return;
            }

            boolean fine = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)
                    == PackageManager.PERMISSION_GRANTED;
            boolean coarse = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)
                    == PackageManager.PERMISSION_GRANTED;
            if (!fine && !coarse) {
                callJs("window.onNativeLocationError('لم يتم منح إذن الموقع')");
                return;
            }

            long now = System.currentTimeMillis();
            Location best = null;
            for (String provider : lm.getProviders(true)) {
                try {
                    Location candidate = lm.getLastKnownLocation(provider);
                    if (isUsableLocation(candidate, now, 10L * 60L * 1000L)
                            && (best == null || candidate.getTime() > best.getTime()
                            || (candidate.getTime() == best.getTime() && candidate.hasAccuracy()
                            && (!best.hasAccuracy() || candidate.getAccuracy() < best.getAccuracy())))) {
                        best = candidate;
                    }
                } catch (SecurityException ignored) { }
            }

            final Location cached = best;
            if (cached != null) {
                callJs("window.onNativeLocation(" + cached.getLatitude() + "," + cached.getLongitude() + ")");
            }

            final boolean[] liveDelivered = {false};
            final LocationListener listener = new LocationListener() {
                @Override public void onLocationChanged(Location location) {
                    if (liveDelivered[0] || !isUsableLocation(location,
                            System.currentTimeMillis(), 2L * 60L * 1000L)) return;
                    liveDelivered[0] = true;
                    try { lm.removeUpdates(this); } catch (SecurityException ignored) { }
                    callJs("window.onNativeLocation(" + location.getLatitude() + "," + location.getLongitude() + ")");
                }
                @Override public void onProviderDisabled(String provider) { }
                @Override public void onProviderEnabled(String provider) { }
                @Override public void onStatusChanged(String provider, int status, Bundle extras) { }
            };

            int requested = 0;
            String[] providers = {LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER};
            for (String provider : providers) {
                if (LocationManager.GPS_PROVIDER.equals(provider) && !fine) continue;
                try {
                    if (lm.isProviderEnabled(provider)) {
                        lm.requestSingleUpdate(provider, listener, Looper.getMainLooper());
                        requested++;
                    }
                } catch (SecurityException | IllegalArgumentException ignored) { }
            }

            if (requested == 0 && cached == null) {
                callJs("window.onNativeLocationError('تعذر تحديد موقع حديث. فعّل GPS أو خدمة الموقع ثم أعد المحاولة.')");
                return;
            }

            new android.os.Handler(Looper.getMainLooper()).postDelayed(() -> {
                if (!liveDelivered[0]) {
                    try { lm.removeUpdates(listener); } catch (SecurityException ignored) { }
                    if (cached == null) {
                        callJs("window.onNativeLocationError('لم يصل تحديث موقع حديث. حاول مرة أخرى في مكان مفتوح.')");
                    }
                }
            }, 30000L);
        } catch (SecurityException e) {
            callJs("window.onNativeLocationError('لم يتم منح إذن الموقع')");
        } catch (Exception e) {
            callJs("window.onNativeLocationError('تعذر تحديد الموقع الآن')");
        }
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQUEST_LOCATION) {
            boolean locationAllowed =
                    checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                    checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
            if (locationAllowed) deliverLocation();
            else callJs("window.onNativeLocationError('فعّل إذن الموقع في الهاتف ثم حاول مجددًا')");
        }
        if (requestCode == REQUEST_NOTIFICATIONS) {
            callJs("window.onNativePermissionResult(" +
                    (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) + ")");
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (resultCode != RESULT_OK || data == null) return;
        Uri uri = data.getData();
        if (uri == null) return;
        try {
            if (requestCode == CREATE_BACKUP && pendingBackup != null) {
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    if (out != null) out.write(pendingBackup.getBytes(StandardCharsets.UTF_8));
                }
                pendingBackup = null;
                callJs("window.onBackupSaved && window.onBackupSaved()");
            } else if (requestCode == SAVE_EXPORT && pendingExport != null) {
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    if (out != null) out.write(pendingExport.getBytes(StandardCharsets.UTF_8));
                }
                pendingExport = null;
                callJs("window.onExportSaved && window.onExportSaved()");
            } else if (requestCode == OPEN_BACKUP) {
                StringBuilder value = new StringBuilder();
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(getContentResolver().openInputStream(uri), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = reader.readLine()) != null) value.append(line);
                }
                String quoted = org.json.JSONObject.quote(value.toString());
                callJs("window.onBackupLoaded && window.onBackupLoaded(" + quoted + ")");
            }
        } catch (Exception e) {
            callJs("window.onBackupError && window.onBackupError('تعذر قراءة أو كتابة ملف النسخة الاحتياطية')");
        }
    }

    @Override protected void onResume() {
        super.onResume();
        ReminderScheduler.restore(this);
        PrayerAdhanScheduler.restore(this);
        IntervalReminderScheduler.restore(this);
    }

    @Override protected void onDestroy() {
        if (dhikrTts != null) {
            try { dhikrTts.stop(); dhikrTts.shutdown(); } catch (Exception ignored) { }
            dhikrTts = null;
        }
        offlineArabicSpeechReady = false;
        super.onDestroy();
    }

    @Override public void onBackPressed() {
        if (webView != null) callJs("window.handleBack && window.handleBack()");
        else super.onBackPressed();
    }

    public class SakinahBridge {
        @JavascriptInterface public boolean isOfflineArabicSpeechReady() {
            return offlineArabicSpeechReady && dhikrTts != null;
        }
        @JavascriptInterface public void speakDhikr(String text) {
            if (text == null || text.trim().isEmpty()) return;
            runOnUiThread(() -> {
                if (!offlineArabicSpeechReady || dhikrTts == null) {
                    callJs("window.onSpeechUnavailable && window.onSpeechUnavailable()");
                    return;
                }
                String value = text.trim();
                try {
                    if (dhikrTts.isSpeaking() && value.equals(currentDhikrSpeech)) {
                        dhikrTts.stop();
                        currentDhikrSpeech = "";
                        callJs("window.onSpeechState && window.onSpeechState(false)");
                        return;
                    }
                    dhikrTts.stop();
                    currentDhikrSpeech = value;
                    int result = dhikrTts.speak(value, TextToSpeech.QUEUE_FLUSH, null,
                            "sakinah-dhikr-" + android.os.SystemClock.elapsedRealtime());
                    if (result != TextToSpeech.SUCCESS) {
                        currentDhikrSpeech = "";
                        callJs("window.onSpeechUnavailable && window.onSpeechUnavailable()");
                    }
                } catch (Exception e) {
                    currentDhikrSpeech = "";
                    callJs("window.onSpeechUnavailable && window.onSpeechUnavailable()");
                }
            });
        }
        @JavascriptInterface public boolean hasAdhanAudio() { return true; }
        @JavascriptInterface public void playAdhanTest() {
            Intent intent = new Intent(MainActivity.this, AdhanPlaybackService.class).setAction(AdhanPlaybackService.ACTION_PLAY);
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(intent); else startService(intent);
        }
        @JavascriptInterface public void skipAdhan() {
            runOnUiThread(() -> {
                boolean stopped = stopService(new Intent(MainActivity.this, AdhanPlaybackService.class));
                Toast.makeText(MainActivity.this, stopped ? "تم تخطي الأذان" : "لا يوجد أذان يعمل الآن", Toast.LENGTH_SHORT).show();
            });
        }
        @JavascriptInterface public boolean canScheduleExactPrayerAlarms() {
            if (Build.VERSION.SDK_INT < 31) return true;
            AlarmManager alarms = (AlarmManager) getSystemService(ALARM_SERVICE);
            return alarms != null && alarms.canScheduleExactAlarms();
        }
        @JavascriptInterface public void requestExactPrayerAlarmPermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 31 && !canScheduleExactPrayerAlarms()) {
                    try {
                        Intent intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                                Uri.parse("package:" + getPackageName()));
                        startActivity(intent);
                    } catch (Exception ignored) { }
                }
            });
        }
        @JavascriptInterface public void setPrayerAdhan(boolean enabled, double lat, double lon) {
            try {
                PrayerAdhanScheduler.configure(MainActivity.this, enabled, lat, lon);
            } catch (Exception e) {
                callJs("window.onReminderError && window.onReminderError()");
            }
        }
        @JavascriptInterface public void requestNotifications() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQUEST_NOTIFICATIONS);
                else callJs("window.onNativePermissionResult(true)");
            });
        }
        @JavascriptInterface public void scheduleDailyReminder(String id, int hour, int minute,
                String title, String body, boolean sound, boolean vibration) {
            runOnUiThread(() -> {
                try {
                    ReminderScheduler.scheduleDaily(MainActivity.this, id, hour, minute,
                            title, body, sound, vibration);
                    callJs("window.onReminderScheduled && window.onReminderScheduled()");
                } catch (Exception e) {
                    callJs("window.onReminderError && window.onReminderError()");
                }
            });
        }
        @JavascriptInterface public void cancelReminder(String id) {
            ReminderScheduler.cancelDaily(MainActivity.this, id);
        }
        @JavascriptInterface public void scheduleDhikrIntervalReminder(int minutes, String type, boolean sound, boolean vibration) {
            try { IntervalReminderScheduler.configure(MainActivity.this, minutes, type, sound, vibration); }
            catch (Exception e) { callJs("window.onReminderError && window.onReminderError()"); }
        }
        @JavascriptInterface public void cancelDhikrIntervalReminder() {
            IntervalReminderScheduler.cancel(MainActivity.this);
        }
        @JavascriptInterface public void scheduleFocusTimer(long delayMs) {
            try {
                FocusTimerScheduler.schedule(MainActivity.this, delayMs);
            } catch (Exception e) {
                callJs("window.onTimerError && window.onTimerError()");
            }
        }
        @JavascriptInterface public void cancelFocusTimer() {
            FocusTimerScheduler.cancel(MainActivity.this);
        }
        @JavascriptInterface public void setImmersive(boolean enabled) {
            runOnUiThread(() -> {
                View decor = getWindow().getDecorView();
                if (enabled) {
                    int flags = View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE;
                    decor.setSystemUiVisibility(flags);
                } else {
                    decor.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
                    getWindow().setStatusBarColor(android.graphics.Color.rgb(7,18,37));
                    getWindow().setNavigationBarColor(android.graphics.Color.rgb(7,18,37));
                }
            });
        }
        @JavascriptInterface public void setSystemBars(String color, boolean darkIcons) {
            runOnUiThread(() -> {
                try {
                    int parsed = android.graphics.Color.parseColor(color);
                    getWindow().setStatusBarColor(parsed);
                    getWindow().setNavigationBarColor(parsed);
                    View decor = getWindow().getDecorView();
                    int flags = decor.getSystemUiVisibility();
                    if (darkIcons) flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    else flags &= ~(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
                    decor.setSystemUiVisibility(flags);
                } catch (Exception ignored) { }
            });
        }
        @JavascriptInterface public void setQuietHours(boolean enabled, String start, String end) {
            getSharedPreferences("sakinah_native_reminders", MODE_PRIVATE).edit()
                    .putBoolean("quiet_enabled", enabled)
                    .putString("quiet_start", start == null ? "22:00" : start)
                    .putString("quiet_end", end == null ? "07:00" : end).apply();
        }
        @JavascriptInterface public void postStatusNotification(String title, String body) {
            Intent intent = new Intent(MainActivity.this, ReminderReceiver.class);
            intent.setAction(ReminderReceiver.ACTION_SHOW);
            intent.putExtra("notificationId", 9600);
            intent.putExtra("title", title);
            intent.putExtra("body", body);
            intent.putExtra("sound", false);
            intent.putExtra("vibration", false);
            sendBroadcast(intent);
        }
        @JavascriptInterface public void playAudioQueue(String urlsJson, String titlesJson, int startIndex, String artist) {
            runOnUiThread(() -> {
                try {
                    org.json.JSONArray urls = new org.json.JSONArray(urlsJson);
                    org.json.JSONArray titles = new org.json.JSONArray(titlesJson);
                    java.util.ArrayList<String> queueUrls = new java.util.ArrayList<>();
                    java.util.ArrayList<String> queueTitles = new java.util.ArrayList<>();
                    for (int i = 0; i < urls.length(); i++) queueUrls.add(urls.getString(i));
                    for (int i = 0; i < titles.length(); i++) queueTitles.add(titles.getString(i));
                    if (queueUrls.isEmpty()) return;
                    Intent intent = new Intent(MainActivity.this, QuranPlaybackService.class);
                    intent.setAction(QuranPlaybackService.ACTION_PLAY);
                    intent.putStringArrayListExtra("queueUrls", queueUrls);
                    intent.putStringArrayListExtra("queueTitles", queueTitles);
                    intent.putExtra("queueIndex", Math.max(0, Math.min(startIndex, queueUrls.size() - 1)));
                    intent.putExtra("artist", artist);
                    if (Build.VERSION.SDK_INT >= 26) startForegroundService(intent);
                    else startService(intent);
                } catch (Exception e) {
                    callJs("window.onAudioPlaybackError && window.onAudioPlaybackError()");
                }
            });
        }
        @JavascriptInterface public void skipAudioNext() {
            Intent intent = new Intent(MainActivity.this, QuranPlaybackService.class).setAction(QuranPlaybackService.ACTION_NEXT);
            startService(intent);
        }
        @JavascriptInterface public void skipAudioPrevious() {
            Intent intent = new Intent(MainActivity.this, QuranPlaybackService.class).setAction(QuranPlaybackService.ACTION_PREVIOUS);
            startService(intent);
        }
        @JavascriptInterface public void setAudioVolume(float volume) {
            Intent intent = new Intent(MainActivity.this, QuranPlaybackService.class);
            intent.setAction(QuranPlaybackService.ACTION_VOLUME);
            intent.putExtra("volume", Math.max(0f, Math.min(1f, volume)));
            startService(intent);
        }
        @JavascriptInterface public void playAudio(String url, String title, String artist) {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(MainActivity.this, QuranPlaybackService.class);
                    intent.setAction(QuranPlaybackService.ACTION_PLAY);
                    intent.putExtra("url", url);
                    intent.putExtra("title", title);
                    intent.putExtra("artist", artist);
                    if (Build.VERSION.SDK_INT >= 26) startForegroundService(intent);
                    else startService(intent);
                } catch (Exception e) {
                    callJs("window.onAudioPlaybackError && window.onAudioPlaybackError()");
                }
            });
        }
        @JavascriptInterface public void pauseAudio() {
            Intent i = new Intent(MainActivity.this, QuranPlaybackService.class).setAction(QuranPlaybackService.ACTION_PAUSE);
            startService(i);
        }
        @JavascriptInterface public void stopAudio() {
            Intent i = new Intent(MainActivity.this, QuranPlaybackService.class).setAction(QuranPlaybackService.ACTION_STOP);
            startService(i);
        }
        @JavascriptInterface public void setAudioRepeat(boolean repeat) {
            Intent i = new Intent(MainActivity.this, QuranPlaybackService.class).setAction(QuranPlaybackService.ACTION_REPEAT);
            i.putExtra("repeat", repeat);
            startService(i);
        }
        @JavascriptInterface public void beep() {
            runOnUiThread(() -> {
                try {
                    ToneGenerator tone = new ToneGenerator(AudioManager.STREAM_SYSTEM, 35);
                    tone.startTone(ToneGenerator.TONE_PROP_BEEP, 45);
                    new android.os.Handler(getMainLooper()).postDelayed(tone::release, 150);
                } catch (Exception ignored) { }
            });
        }
        @JavascriptInterface public void requestLocation() {
            runOnUiThread(() -> {
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED &&
                    checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, REQUEST_LOCATION);
                } else deliverLocation();
            });
        }
        @JavascriptInterface public void vibrate(int ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (v != null && v.hasVibrator()) {
                    if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(Math.max(10, Math.min(ms, 150)), VibrationEffect.DEFAULT_AMPLITUDE));
                    else v.vibrate(Math.max(10, Math.min(ms, 150)));
                }
            } catch (Exception ignored) { }
        }
        @JavascriptInterface public void copyText(String text) {
            runOnUiThread(() -> {
                try {
                    ClipboardManager clipboard = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                    if (clipboard != null) clipboard.setPrimaryClip(ClipData.newPlainText("ذكر من سكينة", text));
                    Toast.makeText(MainActivity.this, "تم نسخ النص", Toast.LENGTH_SHORT).show();
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "تعذر نسخ النص", Toast.LENGTH_SHORT).show();
                }
            });
        }
        @JavascriptInterface public void shareText(String title, String text) {
            runOnUiThread(() -> {
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("text/plain");
                send.putExtra(Intent.EXTRA_SUBJECT, title);
                send.putExtra(Intent.EXTRA_TEXT, text);
                startActivity(Intent.createChooser(send, "مشاركة من سكينة"));
            });
        }
        @JavascriptInterface public void createBackup(String json) {
            runOnUiThread(() -> {
                pendingBackup = json;
                Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                create.addCategory(Intent.CATEGORY_OPENABLE);
                create.setType("application/json");
                create.putExtra(Intent.EXTRA_TITLE, "sakinah-backup.json");
                startActivityForResult(create, CREATE_BACKUP);
            });
        }
        @JavascriptInterface public void openBackup() {
            runOnUiThread(() -> {
                Intent open = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                open.addCategory(Intent.CATEGORY_OPENABLE);
                open.setType("application/json");
                startActivityForResult(open, OPEN_BACKUP);
            });
        }
        @JavascriptInterface public String getAudioPath(String fileName) {
            try {
                String safe = fileName == null ? "" : fileName.replaceAll("[^A-Za-z0-9._-]", "_");
                File dir = getExternalFilesDir(Environment.DIRECTORY_MUSIC);
                if (dir == null) return "";
                File file = new File(dir, safe);
                android.content.SharedPreferences downloads = getSharedPreferences("sakinah_audio_downloads", MODE_PRIVATE);
                long downloadId = downloads.getLong(safe, -1L);
                if (downloadId >= 0) {
                    DownloadManager manager = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                    if (manager == null) return "";
                    DownloadManager.Query query = new DownloadManager.Query().setFilterById(downloadId);
                    try (android.database.Cursor cursor = manager.query(query)) {
                        if (cursor == null || !cursor.moveToFirst()
                                || cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)) != DownloadManager.STATUS_SUCCESSFUL)
                            return "";
                    }
                }
                return file.exists() && file.length() > 0 ? Uri.fromFile(file).toString() : "";
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public long getAudioSize(String fileName) {
            try {
                String safe = fileName == null ? "" : fileName.replaceAll("[^A-Za-z0-9._-]", "_");
                File dir = getExternalFilesDir(Environment.DIRECTORY_MUSIC);
                if (dir == null) return 0L;
                File file = new File(dir, safe);
                android.content.SharedPreferences downloads = getSharedPreferences("sakinah_audio_downloads", MODE_PRIVATE);
                long downloadId = downloads.getLong(safe, -1L);
                if (downloadId >= 0) {
                    DownloadManager manager = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                    if (manager == null) return 0L;
                    DownloadManager.Query query = new DownloadManager.Query().setFilterById(downloadId);
                    try (android.database.Cursor cursor = manager.query(query)) {
                        if (cursor == null || !cursor.moveToFirst()
                                || cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)) != DownloadManager.STATUS_SUCCESSFUL)
                            return 0L;
                    }
                }
                return file.exists() ? file.length() : 0L;
            } catch (Exception e) { return 0L; }
        }
        @JavascriptInterface public boolean deleteAudio(String fileName) {
            try {
                String safe = fileName == null ? "" : fileName.replaceAll("[^A-Za-z0-9._-]", "_");
                File dir = getExternalFilesDir(Environment.DIRECTORY_MUSIC);
                if (dir == null) return false;
                android.content.SharedPreferences downloads = getSharedPreferences("sakinah_audio_downloads", MODE_PRIVATE);
                long downloadId = downloads.getLong(safe, -1L);
                if (downloadId >= 0) {
                    DownloadManager manager = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                    if (manager != null) manager.remove(downloadId);
                    downloads.edit().remove(safe).apply();
                }
                File file = new File(dir, safe);
                return !file.exists() || file.delete();
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void downloadAudio(String url, String fileName) {
            runOnUiThread(() -> {
                try {
                    Uri uri = Uri.parse(url);
                    if (!"https".equals(uri.getScheme()) || !"cdn.islamic.network".equals(uri.getHost())) {
                        callJs("window.onAudioDownloadError && window.onAudioDownloadError('مصدر الصوت غير معتمد')");
                        return;
                    }
                    String safe = fileName == null ? "quran-audio.mp3" : fileName.replaceAll("[^A-Za-z0-9._-]", "_");
                    DownloadManager manager = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                    if (manager == null) throw new IllegalStateException("Download service unavailable");
                    DownloadManager.Request request = new DownloadManager.Request(uri);
                    request.setTitle("سكينة – تلاوة قرآنية");
                    request.setDescription("تنزيل تلاوة للاستماع دون إنترنت");
                    request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    request.setAllowedOverMetered(true);
                    request.setAllowedOverRoaming(false);
                    request.setDestinationInExternalFilesDir(MainActivity.this, Environment.DIRECTORY_MUSIC, safe);
                    long downloadId = manager.enqueue(request);
                    getSharedPreferences("sakinah_audio_downloads", MODE_PRIVATE).edit().putLong(safe, downloadId).apply();
                    callJs("window.onAudioDownloadStarted && window.onAudioDownloadStarted()");
                } catch (Exception e) {
                    callJs("window.onAudioDownloadError && window.onAudioDownloadError('تعذر بدء التنزيل')");
                }
            });
        }
        @JavascriptInterface public void saveTextFile(String fileName, String mimeType, String text) {
            runOnUiThread(() -> {
                try {
                    pendingExport = text;
                    Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    create.addCategory(Intent.CATEGORY_OPENABLE);
                    create.setType(mimeType == null ? "text/plain" : mimeType);
                    create.putExtra(Intent.EXTRA_TITLE, fileName == null ? "sakinah-export.txt" : fileName);
                    startActivityForResult(create, SAVE_EXPORT);
                } catch (Exception e) {
                    callJs("window.onExportError && window.onExportError('تعذر فتح نافذة حفظ الملف')");
                }
            });
        }
        @JavascriptInterface public void clearReminders() {
            ReminderScheduler.cancelAll(MainActivity.this);
        }
        @JavascriptInterface public int clearAudioFiles() {
            try {
                android.content.SharedPreferences downloads = getSharedPreferences("sakinah_audio_downloads", MODE_PRIVATE);
                DownloadManager manager = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                for (Object value : downloads.getAll().values()) if (manager != null && value instanceof Long) manager.remove((Long) value);
                downloads.edit().clear().apply();
                File dir = getExternalFilesDir(Environment.DIRECTORY_MUSIC);
                if (dir == null || !dir.exists()) return 0;
                int removed = 0;
                File[] files = dir.listFiles();
                if (files != null) for (File file : files) if (file.isFile() && file.delete()) removed++;
                return removed;
            } catch (Exception e) { return 0; }
        }
        @JavascriptInterface public void shareImage(String dataUrl, String fileName) {
            runOnUiThread(() -> {
                try {
                    if (dataUrl == null || !dataUrl.startsWith("data:image/png;base64,")) throw new IllegalArgumentException("Invalid image");
                    String encoded = dataUrl.substring(dataUrl.indexOf(',') + 1);
                    byte[] bytes = android.util.Base64.decode(encoded, android.util.Base64.DEFAULT);
                    File dir = new File(getCacheDir(), "shared");
                    if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("Cannot create share directory");
                    String safe = fileName == null ? "sakinah-dhikr.png" : fileName.replaceAll("[^A-Za-z0-9._-]", "_");
                    File image = new File(dir, safe);
                    try (java.io.FileOutputStream out = new java.io.FileOutputStream(image)) { out.write(bytes); }
                    Uri uri = androidx.core.content.FileProvider.getUriForFile(
                            MainActivity.this, getPackageName() + ".provider", image);
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType("image/png");
                    send.putExtra(Intent.EXTRA_STREAM, uri);
                    send.setClipData(android.content.ClipData.newUri(getContentResolver(), "صورة ذكر من سكينة", uri));
                    send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(send, "مشاركة صورة الذكر"));
                } catch (Exception e) {
                    callJs("window.onShareImageError && window.onShareImageError('تعذر إنشاء صورة المشاركة')");
                }
            });
        }
        @JavascriptInterface public void toast(String text) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, text, Toast.LENGTH_SHORT).show());
        }
    }
}
