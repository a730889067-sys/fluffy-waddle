# مُتقِن Android APK 1.1.0

Native Android WebView wrapper for the offline-first مُتقِن study app. Version 1.1.0 adds the Yemen grade 12 scientific library, 18 textbook entries, 28 concise lesson reviews, a 40-question MCQ practice bank, automated-exam resource links, and evidence notes for documented governorate use.

The app bundles the web app under `app/src/main/assets/www`, so the library, notes and local question bank work offline after installation. PDF textbooks and external ministry/platform exam files open from their original sources and require a connection to download; they can then be stored on the phone for offline reading.

## Build

```bash
gradle assembleDebug
```

Installable debug APK: `app/build/outputs/apk/debug/app-debug.apk`

The Android bridge supports native JSON backup export, file selection for backup restore, and Android Back navigation.
