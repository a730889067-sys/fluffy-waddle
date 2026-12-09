# مُتقِن Android APK

Native Android WebView wrapper for the offline-first مُتقِن study app. The app bundles the complete web app under `app/src/main/assets/www`, so core study features work without a server or internet connection.

## Build

```bash
gradle assembleDebug
```

Installable debug APK: `app/build/outputs/apk/debug/app-debug.apk`

The Android bridge supports native JSON backup export via the system Save dialog, file selection for backup restore, and Android Back navigation.
