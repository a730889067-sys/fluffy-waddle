package com.mutaqin.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.AssetManager;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Locale;

public final class LegacyLibraryStore {
    private static final String LEGACY_PACKAGE = "com.mutaqin.app.offline";
    private static final String PREFS = "mutaqin_legacy_library";
    private static final String ASSET_ROOT = "www/library";
    private static final int REQUIRED_PDF_COUNT = 26;
    private static volatile boolean migrationRunning = false;

    private LegacyLibraryStore() { }

    public static synchronized void startMigration(Context context) {
        Context app = context.getApplicationContext();
        if (isReady(app) || migrationRunning) return;
        migrationRunning = true;
        Toast.makeText(app,
            "جارٍ تجهيز الكتب من النسخة السابقة. أبقِ مُتقِن 2.0.1 مثبتًا حتى يكتمل النقل.",
            Toast.LENGTH_LONG).show();

        Thread worker = new Thread(() -> {
            String message;
            try {
                Context legacy = app.createPackageContext(LEGACY_PACKAGE, 0);
                File root = new File(app.getFilesDir(), "mutaqin-library");
                if (!root.exists() && !root.mkdirs()) {
                    throw new IOException("تعذر إنشاء مجلد المكتبة.");
                }
                int copied = copyDirectory(legacy.getAssets(), ASSET_ROOT, root);
                if (copied < REQUIRED_PDF_COUNT) {
                    throw new IOException("لم يتم العثور على ملفات المكتبة كاملة (" + copied + "/26).");
                }
                app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                    .edit().putBoolean("complete", true).putInt("count", copied).apply();
                message = "اكتمل نقل " + copied + " ملف PDF. افتح الكتب والنماذج من مُتقِن 2.0.2.";
            } catch (Exception error) {
                app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                    .edit().putBoolean("complete", false).apply();
                message = "تعذر نقل الكتب من النسخة السابقة. لا تحذف مُتقِن 2.0.1؛ أبقه مثبتًا.";
            } finally {
                migrationRunning = false;
            }
            String finalMessage = message;
            new Handler(Looper.getMainLooper()).post(
                () -> Toast.makeText(app, finalMessage, Toast.LENGTH_LONG).show()
            );
        }, "MutaqinLibraryMigration");
        worker.setDaemon(true);
        worker.start();
    }

    public static boolean isReady(Context context) {
        SharedPreferences prefs = context.getApplicationContext()
            .getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!prefs.getBoolean("complete", false)) return false;
        File root = new File(context.getApplicationContext().getFilesDir(), "mutaqin-library");
        return countPdfFiles(root) >= REQUIRED_PDF_COUNT;
    }

    public static InputStream open(Context context, String assetPath) throws IOException {
        if (assetPath != null && assetPath.startsWith(ASSET_ROOT + "/")
            && !assetPath.contains("..")) {
            String relative = assetPath.substring((ASSET_ROOT + "/").length());
            File file = new File(new File(context.getFilesDir(), "mutaqin-library"), relative);
            if (file.isFile() && file.canRead()) return new FileInputStream(file);
            throw new FileNotFoundException("Library migration has not completed: " + relative);
        }
        return context.getAssets().open(assetPath);
    }

    private static int copyDirectory(AssetManager assets, String assetDirectory, File outputDirectory)
        throws IOException {
        String[] names = assets.list(assetDirectory);
        if (names == null) return 0;
        int copied = 0;
        for (String name : names) {
            if (name == null || name.isEmpty() || name.contains("/") || name.contains("..")) continue;
            String childAsset = assetDirectory + "/" + name;
            if (name.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
                if (!outputDirectory.exists() && !outputDirectory.mkdirs()) {
                    throw new IOException("تعذر إنشاء مجلد فرعي للمكتبة.");
                }
                File output = new File(outputDirectory, name);
                if (output.isFile() && output.length() > 1000 && isPdf(output)) {
                    copied++;
                    continue;
                }
                File partial = new File(output.getAbsolutePath() + ".part");
                try (InputStream input = new BufferedInputStream(assets.open(childAsset));
                     OutputStream stream = new BufferedOutputStream(new FileOutputStream(partial, false))) {
                    byte[] header = new byte[5];
                    int headerBytes = input.read(header);
                    if (headerBytes != 5 || header[0] != '%' || header[1] != 'P'
                        || header[2] != 'D' || header[3] != 'F' || header[4] != '-') {
                        throw new IOException("ملف PDF غير صالح: " + name);
                    }
                    stream.write(header);
                    byte[] buffer = new byte[32768];
                    int read;
                    while ((read = input.read(buffer)) != -1) stream.write(buffer, 0, read);
                    stream.flush();
                } catch (Exception error) {
                    partial.delete();
                    throw error;
                }
                if (output.exists() && !output.delete()) {
                    partial.delete();
                    throw new IOException("تعذر استبدال ملف مكتبة قديم.");
                }
                if (!partial.renameTo(output)) {
                    partial.delete();
                    throw new IOException("تعذر حفظ ملف المكتبة.");
                }
                copied++;
            } else {
                File childDirectory = new File(outputDirectory, name);
                if (!childDirectory.exists() && !childDirectory.mkdirs()) {
                    throw new IOException("تعذر إنشاء مجلد المكتبة.");
                }
                copied += copyDirectory(assets, childAsset, childDirectory);
            }
        }
        return copied;
    }

    private static boolean isPdf(File file) {
        try (InputStream input = new FileInputStream(file)) {
            byte[] header = new byte[5];
            return input.read(header) == 5 && header[0] == '%' && header[1] == 'P'
                && header[2] == 'D' && header[3] == 'F' && header[4] == '-';
        } catch (Exception ignored) {
            return false;
        }
    }

    private static int countPdfFiles(File directory) {
        File[] files = directory.listFiles();
        if (files == null) return 0;
        int count = 0;
        for (File file : files) {
            if (file.isDirectory()) count += countPdfFiles(file);
            else if (file.getName().toLowerCase(Locale.ROOT).endsWith(".pdf")
                && file.length() > 1000 && isPdf(file)) count++;
        }
        return count;
    }
}
