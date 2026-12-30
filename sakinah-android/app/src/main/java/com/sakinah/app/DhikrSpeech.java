package com.sakinah.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;

import java.util.Locale;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

public final class DhikrSpeech {
    private DhikrSpeech() { }

    static Voice findOfflineArabicVoice(TextToSpeech engine) {
        if (engine == null) return null;
        try {
            Set<Voice> voices = engine.getVoices();
            if (voices == null) return null;
            Voice selected = null;
            int selectedScore = Integer.MAX_VALUE;
            for (Voice voice : voices) {
                Locale locale = voice.getLocale();
                if (locale == null || !"ar".equalsIgnoreCase(locale.getLanguage())
                        || voice.isNetworkConnectionRequired()) continue;
                String country = locale.getCountry();
                int score = "SA".equalsIgnoreCase(country) ? 0
                        : ("YE".equalsIgnoreCase(country) ? 1
                        : ("EG".equalsIgnoreCase(country) ? 2 : 3));
                if (score < selectedScore) {
                    selected = voice;
                    selectedScore = score;
                }
            }
            return selected;
        } catch (Exception ignored) {
            return null;
        }
    }

    static void speakFromReceiver(Context context, String text,
                                  BroadcastReceiver.PendingResult pendingResult) {
        if (context == null || pendingResult == null || text == null || text.trim().isEmpty()) {
            if (pendingResult != null) pendingResult.finish();
            return;
        }
        Context app = context.getApplicationContext();
        Handler main = new Handler(Looper.getMainLooper());
        AtomicBoolean finished = new AtomicBoolean(false);
        AtomicReference<TextToSpeech> engineRef = new AtomicReference<>();
        PowerManager.WakeLock wakeLock = null;
        try {
            PowerManager power = (PowerManager) app.getSystemService(Context.POWER_SERVICE);
            if (power != null) {
                wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Sakinah:DhikrSpeech");
                wakeLock.acquire(8500L);
            }
        } catch (Exception ignored) { }
        final PowerManager.WakeLock heldLock = wakeLock;
        Runnable finish = () -> {
            if (!finished.compareAndSet(false, true)) return;
            TextToSpeech engine = engineRef.getAndSet(null);
            if (engine != null) {
                try { engine.stop(); } catch (Exception ignored) { }
                try { engine.shutdown(); } catch (Exception ignored) { }
            }
            if (heldLock != null) {
                try { if (heldLock.isHeld()) heldLock.release(); } catch (Exception ignored) { }
            }
            try { pendingResult.finish(); } catch (Exception ignored) { }
        };
        main.postDelayed(finish, 8000L);
        main.post(() -> {
            if (finished.get()) return;
            try {
                final TextToSpeech[] holder = new TextToSpeech[1];
                holder[0] = new TextToSpeech(app, status -> {
                    TextToSpeech engine = holder[0];
                    if (finished.get()) {
                        if (engine != null) engine.shutdown();
                        return;
                    }
                    if (status != TextToSpeech.SUCCESS || engine == null) {
                        finish.run();
                        return;
                    }
                    Voice voice = findOfflineArabicVoice(engine);
                    if (voice == null || engine.setVoice(voice) != TextToSpeech.SUCCESS) {
                        finish.run();
                        return;
                    }
                    engine.setSpeechRate(0.90f);
                    engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override public void onStart(String utteranceId) { }
                        @Override public void onDone(String utteranceId) { main.post(finish); }
                        @Override public void onError(String utteranceId) { main.post(finish); }
                    });
                    int result = engine.speak(text, TextToSpeech.QUEUE_FLUSH, null,
                            "sakinah-reminder-" + System.currentTimeMillis());
                    if (result != TextToSpeech.SUCCESS) finish.run();
                });
                engineRef.set(holder[0]);
            } catch (Exception ignored) {
                finish.run();
            }
        });
    }
}