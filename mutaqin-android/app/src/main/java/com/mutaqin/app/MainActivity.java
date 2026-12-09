package com.mutaqin.app;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import android.view.Window;
import android.view.View;
import java.io.OutputStream;

public class MainActivity extends Activity {
    private static final int REQUEST_OPEN_BACKUP=4101, REQUEST_SAVE_BACKUP=4102, REQUEST_STORAGE=4103;
    private WebView webView; private ValueCallback<Uri[]> fileChooserCallback; private byte[] pendingExportBytes;
    private String pendingUrl, pendingName;
    @Override public void onCreate(Bundle state){
        super.onCreate(state); Window w=getWindow();w.setStatusBarColor(0xFFF5F3EB);w.setNavigationBarColor(0xFFF5F3EB);w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        webView=new WebView(this);webView.setBackgroundColor(0xFFF5F3EB);WebSettings s=webView.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(true);s.setAllowContentAccess(true);s.setLoadsImagesAutomatically(true);s.setDefaultTextEncodingName("UTF-8");s.setSupportZoom(false);s.setTextZoom(100);
        webView.addJavascriptInterface(new AndroidBridge(),"MutaqinAndroid");
        webView.setWebViewClient(new WebViewClient());
        webView.setDownloadListener((url,ua,disposition,mime,length)->beginDownload(url,disposition,mime,ua));
        webView.setWebChromeClient(new WebChromeClient(){@Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){if(fileChooserCallback!=null)fileChooserCallback.onReceiveValue(null);fileChooserCallback=cb;Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("*/*");try{startActivityForResult(i,REQUEST_OPEN_BACKUP);}catch(ActivityNotFoundException e){fileChooserCallback=null;cb.onReceiveValue(null);}return true;}});
        setContentView(webView);webView.loadUrl("file:///android_asset/www/index.html");
    }
    private void beginDownload(String url,String disposition,String mime,String ua){
        if(url==null||!url.startsWith("https://")){Toast.makeText(this,"رابط التنزيل غير آمن أو غير صالح.",Toast.LENGTH_LONG).show();return;}
        if(Build.VERSION.SDK_INT<=28&&checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)!=PackageManager.PERMISSION_GRANTED){pendingUrl=url;pendingName=URLUtil.guessFileName(url,disposition,mime);requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE},REQUEST_STORAGE);return;}
        enqueueDownload(url,URLUtil.guessFileName(url,disposition,mime),ua);
    }
    private void enqueueDownload(String url,String name,String ua){try{DownloadManager.Request r=new DownloadManager.Request(Uri.parse(url));r.setTitle(name);r.setDescription("تنزيل ملف من مصدر تعليمي داخل مُتقِن");r.setMimeType("application/pdf");r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);r.setAllowedOverMetered(true);r.setAllowedOverRoaming(false);if(ua!=null)r.addRequestHeader("User-Agent",ua);r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,name);((DownloadManager)getSystemService(DOWNLOAD_SERVICE)).enqueue(r);Toast.makeText(this,"بدأ تنزيل الملف. تابع التقدم في إشعارات أندرويد.",Toast.LENGTH_LONG).show();}catch(Exception e){Toast.makeText(this,"تعذر بدء التنزيل من هذا المصدر.",Toast.LENGTH_LONG).show();}}
    private class AndroidBridge{
        @JavascriptInterface public void saveFile(String name,String mime,String b64){runOnUiThread(()->{try{pendingExportBytes=Base64.decode(b64,Base64.DEFAULT);Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType(mime==null?"application/json":mime);i.putExtra(Intent.EXTRA_TITLE,name==null?"mutaqin-backup.json":name);startActivityForResult(i,REQUEST_SAVE_BACKUP);}catch(Exception e){Toast.makeText(MainActivity.this,"تعذر تجهيز الملف.",Toast.LENGTH_LONG).show();}});}
        @JavascriptInterface public void closeApp(){runOnUiThread(MainActivity.this::finish);}
    }
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){super.onRequestPermissionsResult(request,permissions,results);if(request==REQUEST_STORAGE){if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)enqueueDownload(pendingUrl,pendingName,null);else Toast.makeText(this,"لم تمنح إذن حفظ الملف.",Toast.LENGTH_LONG).show();pendingUrl=null;pendingName=null;}}
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==REQUEST_OPEN_BACKUP&&fileChooserCallback!=null){Uri[] u=result==RESULT_OK&&data!=null?new Uri[]{data.getData()}:null;fileChooserCallback.onReceiveValue(u);fileChooserCallback=null;}else if(request==REQUEST_SAVE_BACKUP&&result==RESULT_OK&&data!=null&&pendingExportBytes!=null){try(OutputStream o=getContentResolver().openOutputStream(data.getData())){o.write(pendingExportBytes);o.flush();}catch(Exception e){Toast.makeText(this,"تعذر حفظ النسخة.",Toast.LENGTH_LONG).show();}pendingExportBytes=null;}}
    @Override public void onBackPressed(){
        if(webView!=null&&webView.canGoBack()){webView.goBack();}
        else if(webView!=null){webView.evaluateJavascript("window.dispatchEvent(new Event('mutaqin-android-back'))",null);}
        else super.onBackPressed();
    }
    @Override protected void onDestroy(){if(fileChooserCallback!=null)fileChooserCallback.onReceiveValue(null);if(webView!=null){webView.removeJavascriptInterface("MutaqinAndroid");webView.destroy();}super.onDestroy();}
}