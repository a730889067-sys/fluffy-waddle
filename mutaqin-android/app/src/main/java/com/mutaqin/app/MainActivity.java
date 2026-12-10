package com.mutaqin.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Handler;
import android.provider.Settings;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.pdf.PdfRenderer;
import android.os.ParcelFileDescriptor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.ImageView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends Activity {
    public static MainActivity activeActivity;
    private static final int REQUEST_OPEN_BACKUP=4101, REQUEST_SAVE_BACKUP=4102, REQUEST_STORAGE=4103;
    private FrameLayout root;
    private WebView appWebView, sourceWebView;
    private LinearLayout sourcePanel;
    private TextView sourceTitle;
    private ValueCallback<Uri[]> fileChooserCallback;
    private byte[] pendingExportBytes;
    private String pendingUrl, pendingName, pendingReferer, pendingMime;
    private String pendingReminderTime, pendingReminderTask;
    private static final int REQUEST_NOTIFICATIONS=4104;
    private SharedPreferences downloadPrefs;
    private LinearLayout pdfPanel;
    private ImageView pdfPageImage;
    private ScrollView pdfScroll;
    private TextView pdfTitle, pdfPageStatus;
    private Button pdfPrevious, pdfNext;
    private PdfRenderer pdfRenderer;
    private ParcelFileDescriptor pdfDescriptor;
    private Bitmap pdfBitmap;
    private int pdfPageIndex=0;

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        activeActivity=this;
        downloadPrefs=getSharedPreferences("mutaqin_downloads",MODE_PRIVATE);
        Window w=getWindow();
        w.setStatusBarColor(0xFFF5F3EB);
        w.setNavigationBarColor(0xFFF5F3EB);
        w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);

        root=new FrameLayout(this);
        appWebView=createWebView();
        appWebView.addJavascriptInterface(new AndroidBridge(),"MutaqinAndroid");
        appWebView.setWebViewClient(new WebViewClient());
        root.addView(appWebView,new FrameLayout.LayoutParams(-1,-1));
        createSourcePanel();
        root.addView(sourcePanel,new FrameLayout.LayoutParams(-1,-1));
        createPdfReaderPanel();
        root.addView(pdfPanel,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        LegacyLibraryStore.startMigration(this);
        appWebView.loadUrl("file:///android_asset/www/index.html");
    }

    private WebView createWebView(){
        WebView view=new WebView(this);
        view.setBackgroundColor(0xFFF5F3EB);
        WebSettings settings=view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setLoadsImagesAutomatically(true);
        settings.setDefaultTextEncodingName("UTF-8");
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);
        settings.setSupportMultipleWindows(false);
        return view;
    }

    private void createSourcePanel(){
        sourcePanel=new LinearLayout(this);
        sourcePanel.setOrientation(LinearLayout.VERTICAL);
        sourcePanel.setBackgroundColor(0xFFF5F3EB);

        LinearLayout bar=new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(6),dp(5),dp(6),dp(5));
        bar.setBackgroundColor(0xFFFFFFFF);

        Button back=new Button(this);
        back.setText("رجوع");
        back.setTextSize(13);
        back.setOnClickListener(v->hideSource());
        bar.addView(back,new LinearLayout.LayoutParams(dp(70),dp(44)));

        sourceTitle=new TextView(this);
        sourceTitle.setText("ملف الكتاب");
        sourceTitle.setTextSize(13);
        sourceTitle.setTextColor(0xFF26364B);
        sourceTitle.setGravity(Gravity.CENTER);
        sourceTitle.setMaxLines(2);
        bar.addView(sourceTitle,new LinearLayout.LayoutParams(0,dp(48),1f));

        Button downloads=new Button(this);
        downloads.setText("التنزيلات");
        downloads.setTextSize(12);
        downloads.setOnClickListener(v->{
            hideSource();
            appWebView.evaluateJavascript("window.showDownloadsTab && window.showDownloadsTab()",null);
        });
        bar.addView(downloads,new LinearLayout.LayoutParams(dp(92),dp(44)));

        sourcePanel.addView(bar,new LinearLayout.LayoutParams(-1,dp(56)));
        sourceWebView=createWebView();
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(sourceWebView,true);
        sourceWebView.setDownloadListener((url,ua,disposition,mime,length)->
            beginDownload(url,disposition,mime,ua,sourceWebView.getUrl()));
        sourceWebView.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,String url){
                return handleSourceNavigation(url);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,android.webkit.WebResourceRequest request){
                return handleSourceNavigation(request.getUrl().toString());
            }
            @Override public void onPageFinished(WebView view,String url){
                super.onPageFinished(view,url);
                if(sourceTitle!=null&&url!=null){
                    String host=Uri.parse(url).getHost();
                    if(host!=null) sourceTitle.setText("داخل مُتقِن · "+host);
                }
            }
        });
        sourceWebView.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(fileChooserCallback!=null) fileChooserCallback.onReceiveValue(null);
                fileChooserCallback=callback;
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                try{startActivityForResult(intent,REQUEST_OPEN_BACKUP);}
                catch(ActivityNotFoundException e){fileChooserCallback=null;callback.onReceiveValue(null);}
                return true;
            }
        });
        sourcePanel.addView(sourceWebView,new LinearLayout.LayoutParams(-1,0,1f));
        sourcePanel.setVisibility(View.GONE);
    }

    private boolean handleSourceNavigation(String raw){
        if(raw==null) return true;
        Uri uri=Uri.parse(raw);
        String scheme=uri.getScheme()==null?"":uri.getScheme().toLowerCase();
        if("intent".equals(scheme)||"tg".equals(scheme)||"market".equals(scheme)) return true;
        if("http".equals(scheme)||"https".equals(scheme)){
            String lower=raw.toLowerCase();
            if(lower.matches(".*\\\\.pdf(?:[?#].*)?$")||lower.contains("export=download")){
                beginDownload(raw,null,"application/pdf",null,sourceWebView.getUrl());
                return true;
            }
            return false;
        }
        return true;
    }

    private String normalizeSourceUrl(String raw){
        try{
            Uri uri=Uri.parse(raw);
            if("t.me".equalsIgnoreCase(uri.getHost())){
                String path=uri.getPath()==null?"/":uri.getPath();
                String[] parts=path.split("/");
                if(parts.length>=3&&!"s".equals(parts[1])&&!"c".equals(parts[1])&&!path.startsWith("/+")){
                    return uri.buildUpon().path("/s"+path).build().toString();
                }
            }
        }catch(Exception ignored){}
        return raw;
    }

    private void showSource(String url,String title){
        if(url==null||!url.startsWith("https://")){
            Toast.makeText(this,"رابط المصدر غير صالح.",Toast.LENGTH_LONG).show();
            return;
        }
        sourceTitle.setText(title==null||title.trim().isEmpty()?"مصدر الكتاب أو النموذج":title);
        sourcePanel.setVisibility(View.VISIBLE);
        sourceWebView.loadUrl(normalizeSourceUrl(url));
    }

    private void hideSource(){
        if(sourceWebView!=null) sourceWebView.stopLoading();
        if(sourcePanel!=null) sourcePanel.setVisibility(View.GONE);
    }

    private void createPdfReaderPanel(){
        pdfPanel=new LinearLayout(this);
        pdfPanel.setOrientation(LinearLayout.VERTICAL);
        pdfPanel.setBackgroundColor(0xFFF5F3EB);
        LinearLayout bar=new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(4),dp(4),dp(4),dp(4));
        bar.setBackgroundColor(0xFFFFFFFF);
        Button close=new Button(this);
        close.setText("رجوع");close.setTextSize(11);
        close.setOnClickListener(v->hidePdfReader());
        bar.addView(close,new LinearLayout.LayoutParams(dp(58),dp(44)));
        pdfPrevious=new Button(this);
        pdfPrevious.setText("السابق");pdfPrevious.setTextSize(10);
        pdfPrevious.setOnClickListener(v->showPdfPage(pdfPageIndex-1));
        bar.addView(pdfPrevious,new LinearLayout.LayoutParams(dp(58),dp(44)));
        pdfTitle=new TextView(this);
        pdfTitle.setText("ملف PDF");pdfTitle.setTextColor(0xFF26364B);
        pdfTitle.setTextSize(12);pdfTitle.setGravity(Gravity.CENTER);pdfTitle.setMaxLines(2);
        bar.addView(pdfTitle,new LinearLayout.LayoutParams(0,dp(48),1f));
        pdfPageStatus=new TextView(this);
        pdfPageStatus.setText("0/0");pdfPageStatus.setTextColor(0xFF26364B);
        pdfPageStatus.setTextSize(10);pdfPageStatus.setGravity(Gravity.CENTER);
        bar.addView(pdfPageStatus,new LinearLayout.LayoutParams(dp(48),dp(44)));
        pdfNext=new Button(this);
        pdfNext.setText("التالي");pdfNext.setTextSize(10);
        pdfNext.setOnClickListener(v->showPdfPage(pdfPageIndex+1));
        bar.addView(pdfNext,new LinearLayout.LayoutParams(dp(58),dp(44)));
        pdfPanel.addView(bar,new LinearLayout.LayoutParams(-1,dp(56)));
        pdfScroll=new ScrollView(this);
        pdfPageImage=new ImageView(this);
        pdfPageImage.setBackgroundColor(0xFFFFFFFF);
        pdfPageImage.setAdjustViewBounds(true);
        pdfPageImage.setScaleType(ImageView.ScaleType.FIT_CENTER);
        pdfScroll.addView(pdfPageImage,new ScrollView.LayoutParams(-1,-2));
        pdfPanel.addView(pdfScroll,new LinearLayout.LayoutParams(-1,0,1f));
        pdfPanel.setVisibility(View.GONE);
    }

    private void showBundledPdf(String assetPath,String title){
        if(assetPath==null||!assetPath.startsWith("www/library/")||assetPath.contains("..")){
            Toast.makeText(this,"مسار ملف PDF غير صالح.",Toast.LENGTH_LONG).show();return;
        }
        closePdfDocument();
        File target=new File(getCacheDir(),"mutaqin-bundled-"+Integer.toHexString(assetPath.hashCode())+".pdf");
        try(InputStream input=LegacyLibraryStore.open(this,assetPath);FileOutputStream output=new FileOutputStream(target,false)){
            byte[] buffer=new byte[16384];int count;
            while((count=input.read(buffer))!=-1)output.write(buffer,0,count);
            output.flush();
            pdfDescriptor=ParcelFileDescriptor.open(target,ParcelFileDescriptor.MODE_READ_ONLY);
            pdfRenderer=new PdfRenderer(pdfDescriptor);
            if(pdfRenderer.getPageCount()<1)throw new IllegalStateException("PDF has no pages");
            pdfPageIndex=0;
            pdfTitle.setText(title==null||title.trim().isEmpty()?"ملف PDF":title);
            sourcePanel.setVisibility(View.GONE);
            pdfPanel.setVisibility(View.VISIBLE);
            showPdfPage(0);
        }catch(Exception e){
            closePdfDocument();pdfPanel.setVisibility(View.GONE);
            Toast.makeText(this,LegacyLibraryStore.isReady(this)?"تعذر فتح ملف PDF المدمج.":"لم يكتمل نقل الكتب من النسخة السابقة بعد. أبقِ النسخة القديمة مثبتة حتى يظهر إشعار اكتمال النقل.",Toast.LENGTH_LONG).show();
        }
    }

    private void showPdfPage(int index){
        if(pdfRenderer==null)return;
        int count=pdfRenderer.getPageCount();
        if(index<0||index>=count)return;
        PdfRenderer.Page page=null;
        try{
            page=pdfRenderer.openPage(index);
            int width=Math.max(dp(300),getResources().getDisplayMetrics().widthPixels-dp(16));
            int height=Math.max(dp(300),(int)((double)width*page.getHeight()/page.getWidth()));
            Bitmap next=Bitmap.createBitmap(width,height,Bitmap.Config.ARGB_8888);
            next.eraseColor(0xFFFFFFFF);
            page.render(next,null,null,PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
            if(pdfBitmap!=null&&!pdfBitmap.isRecycled())pdfBitmap.recycle();
            pdfBitmap=next;pdfPageImage.setImageBitmap(pdfBitmap);pdfPageIndex=index;
            pdfPageStatus.setText((index+1)+"/"+count);
            pdfPrevious.setEnabled(index>0);pdfNext.setEnabled(index<count-1);
            pdfScroll.post(()->pdfScroll.scrollTo(0,0));
        }catch(Exception e){Toast.makeText(this,"تعذر عرض صفحة PDF.",Toast.LENGTH_SHORT).show();}
        finally{if(page!=null)page.close();}
    }

    private void hidePdfReader(){
        if(pdfPanel!=null)pdfPanel.setVisibility(View.GONE);
        closePdfDocument();
    }

    private void closePdfDocument(){
        if(pdfRenderer!=null){try{pdfRenderer.close();}catch(Exception ignored){}pdfRenderer=null;}
        if(pdfDescriptor!=null){try{pdfDescriptor.close();}catch(Exception ignored){}pdfDescriptor=null;}
        if(pdfPageImage!=null)pdfPageImage.setImageDrawable(null);
        if(pdfBitmap!=null&&!pdfBitmap.isRecycled()){pdfBitmap.recycle();pdfBitmap=null;}
    }

    private int dp(int value){return (int)(value*getResources().getDisplayMetrics().density+0.5f);}

    private void beginDownload(String url,String disposition,String mime,String ua,String referer){
        if(url==null||!url.startsWith("https://")){
            Toast.makeText(this,"رابط التنزيل غير صالح.",Toast.LENGTH_LONG).show();
            return;
        }
        String name=URLUtil.guessFileName(url,disposition,mime);
        queueDownload(url,name,ua,referer,mime);
    }

    private void queueDownload(String url,String name,String ua,String referer,String mime){
        if(url==null||!url.startsWith("https://")){
            Toast.makeText(this,"رابط التنزيل غير صالح.",Toast.LENGTH_LONG).show();
            return;
        }
        if(Build.VERSION.SDK_INT<=28&&checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)!=PackageManager.PERMISSION_GRANTED){
            pendingUrl=url;pendingName=name;pendingReferer=referer;pendingMime=mime;
            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE},REQUEST_STORAGE);
            return;
        }
        enqueueDownload(url,name,ua,referer,mime);
    }

    private void enqueueDownload(String url,String name,String ua,String referer,String mime){
        try{
            String safe=name==null||name.trim().isEmpty()?"ملف-مُتقِن.pdf":name;
            safe=safe.replace('/','_').replace(':','_').replace('?','_').replace('"','_').replace('<','_').replace('>','_').replace('|','_');
            if(!safe.toLowerCase().endsWith(".pdf")&&(mime==null||mime.toLowerCase().contains("pdf"))) safe+=".pdf";

            DownloadManager.Request request=new DownloadManager.Request(Uri.parse(url));
            request.setTitle(safe);
            request.setDescription("تنزيل داخل مُتقِن · "+safe);
            request.setMimeType(mime==null?"application/pdf":mime);
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setAllowedOverMetered(true);
            request.setAllowedOverRoaming(false);
            String agent=ua;
            if(agent==null||agent.trim().isEmpty()) agent=WebSettings.getDefaultUserAgent(this);
            request.addRequestHeader("User-Agent",agent);
            String cookie=CookieManager.getInstance().getCookie(url);
            if(cookie!=null&&!cookie.isEmpty()) request.addRequestHeader("Cookie",cookie);
            if(referer!=null&&!referer.isEmpty()) request.addRequestHeader("Referer",referer);

            File folder=new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),"Mutaqin");
            if(Build.VERSION.SDK_INT<=28&&!folder.exists()) folder.mkdirs();
            request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,"Mutaqin/"+safe);

            long id=((DownloadManager)getSystemService(DOWNLOAD_SERVICE)).enqueue(request);
            rememberDownload(id,safe);
            Toast.makeText(this,"بدأ تنزيل: "+safe,Toast.LENGTH_LONG).show();
            if(appWebView!=null) appWebView.evaluateJavascript("window.refreshDownloads && window.refreshDownloads()",null);
        }catch(Exception e){
            Toast.makeText(this,"تعذر بدء التنزيل. افتح المصدر وجرب ملف PDF داخله.",Toast.LENGTH_LONG).show();
        }
    }

    private synchronized void rememberDownload(long id,String name){
        String ids=downloadPrefs.getString("ids","");
        downloadPrefs.edit().putString("ids",ids.isEmpty()?String.valueOf(id):ids+","+id).putString("name_"+id,name).apply();
    }

    private synchronized List<Long> rememberedIds(){
        List<Long> ids=new ArrayList<>();
        String raw=downloadPrefs.getString("ids","");
        for(String part:raw.split(",")){
            try{if(!part.trim().isEmpty()) ids.add(Long.parseLong(part.trim()));}catch(Exception ignored){}
        }
        return ids;
    }

    private String downloadSnapshot(){
        JSONArray result=new JSONArray();
        DownloadManager manager=(DownloadManager)getSystemService(DOWNLOAD_SERVICE);
        for(Long id:rememberedIds()){
            Cursor cursor=null;
            try{
                cursor=manager.query(new DownloadManager.Query().setFilterById(id));
                if(cursor==null||!cursor.moveToFirst()) continue;
                int status=cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                long total=cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                long done=cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                int reason=cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
                JSONObject item=new JSONObject();
                item.put("id",id);
                item.put("name",downloadPrefs.getString("name_"+id,"ملف مُتقِن"));
                item.put("total",total);
                item.put("downloaded",done);
                item.put("progress",total>0?Math.min(100,(int)(done*100/total)):0);
                item.put("status",status);
                item.put("reason",reason);
                String label="قيد الانتظار";
                if(status==DownloadManager.STATUS_RUNNING) label="جارٍ التنزيل";
                else if(status==DownloadManager.STATUS_PAUSED) label="متوقف مؤقتًا";
                else if(status==DownloadManager.STATUS_SUCCESSFUL) label="اكتمل التنزيل";
                else if(status==DownloadManager.STATUS_FAILED) label="فشل التنزيل";
                item.put("statusText",label);
                result.put(item);
            }catch(Exception ignored){
            }finally{if(cursor!=null)cursor.close();}
        }
        return result.toString();
    }

    public void showStudyReminderInApp(String task){
        runOnUiThread(()->{if(hasWindowFocus())Toast.makeText(this,"حان وقت المذاكرة: "+task,Toast.LENGTH_LONG).show();});
    }

    private void applyStudyReminder(String time,String task){
        if(Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
            pendingReminderTime=time;pendingReminderTask=task;
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},REQUEST_NOTIFICATIONS);
            return;
        }
        StudyReminderScheduler.schedule(this,time,task);
        Toast.makeText(this,"تم ضبط تذكير المذاكرة اليومي.",Toast.LENGTH_LONG).show();
    }

    private class AndroidBridge{
        @JavascriptInterface public String getCatalogJson(){
            try(InputStream input=getAssets().open("www/catalog.json");
                ByteArrayOutputStream output=new ByteArrayOutputStream()){
                byte[] buffer=new byte[8192];int count;
                while((count=input.read(buffer))!=-1)output.write(buffer,0,count);
                return output.toString("UTF-8");
            }catch(Exception e){return "";}
        }
        @JavascriptInterface public void openBundledPdf(String assetPath,String title){runOnUiThread(()->showBundledPdf(assetPath,title));}
        @JavascriptInterface public void openSource(String url,String title){runOnUiThread(()->showSource(url,title));}
        @JavascriptInterface public void startDownload(String url,String title,String referer){
            runOnUiThread(()->queueDownload(url,title,null,referer,"application/pdf"));
        }
        @JavascriptInterface public String getDownloadsSnapshot(){return downloadSnapshot();}
        @JavascriptInterface public void hideSource(){runOnUiThread(MainActivity.this::hideSource);}
        @JavascriptInterface public void saveFile(String name,String mime,String b64){
            runOnUiThread(()->{
                try{
                    pendingExportBytes=Base64.decode(b64,Base64.DEFAULT);
                    Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType(mime==null?"application/json":mime);
                    intent.putExtra(Intent.EXTRA_TITLE,name==null?"mutaqin-backup.json":name);
                    startActivityForResult(intent,REQUEST_SAVE_BACKUP);
                }catch(Exception e){Toast.makeText(MainActivity.this,"تعذر تجهيز الملف.",Toast.LENGTH_LONG).show();}
            });
        }
        @JavascriptInterface public void scheduleStudyReminder(String time,String task){
            runOnUiThread(()->applyStudyReminder(time,task));
        }
        @JavascriptInterface public void cancelStudyReminder(){
            runOnUiThread(()->{StudyReminderScheduler.cancel(MainActivity.this);Toast.makeText(MainActivity.this,"تم إلغاء تذكير المذاكرة.",Toast.LENGTH_SHORT).show();});
        }
        @JavascriptInterface public void openExactAlarmSettings(){
            runOnUiThread(()->{
                if(Build.VERSION.SDK_INT>=31){
                    try{startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));}
                    catch(Exception e){Toast.makeText(MainActivity.this,"افتح إعدادات التطبيقات ثم التنبيهات الدقيقة.",Toast.LENGTH_LONG).show();}
                }else Toast.makeText(MainActivity.this,"جهازك لا يحتاج إلى هذا الإذن.",Toast.LENGTH_SHORT).show();
            });
        }
        @JavascriptInterface public String getNotificationState(){
            NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
            boolean enabled=Build.VERSION.SDK_INT<24 || nm.areNotificationsEnabled();
            boolean exact=Build.VERSION.SDK_INT<31 || ((AlarmManager)getSystemService(ALARM_SERVICE)).canScheduleExactAlarms();
            return "{\"notifications\":"+enabled+",\"exactAlarm\":"+exact+"}";
        }
        @JavascriptInterface public void openSupportWhatsApp(){
            runOnUiThread(()->{
                try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://wa.me/967730889067")));}
                catch(Exception e){Toast.makeText(MainActivity.this,"تعذر فتح واتساب. تأكد من تثبيته أو افتح الرابط يدويًا.",Toast.LENGTH_LONG).show();}
            });
        }
        @JavascriptInterface public void playSoftChime(){
            runOnUiThread(()->{
                try{
                    ToneGenerator tone=new ToneGenerator(AudioManager.STREAM_NOTIFICATION,22);
                    tone.startTone(ToneGenerator.TONE_PROP_ACK,260);
                    new Handler(getMainLooper()).postDelayed(tone::release,360);
                }catch(Exception ignored){}
            });
        }
        @JavascriptInterface public void closeApp(){runOnUiThread(MainActivity.this::finish);}
    }

    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){
        super.onRequestPermissionsResult(request,permissions,results);
        if(request==REQUEST_NOTIFICATIONS){
            if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED && pendingReminderTime!=null){
                StudyReminderScheduler.schedule(this,pendingReminderTime,pendingReminderTask);
                Toast.makeText(this,"تم ضبط تذكير المذاكرة اليومي.",Toast.LENGTH_LONG).show();
            }else Toast.makeText(this,"اسمح بالإشعارات من إعدادات الهاتف لتفعيل التذكير.",Toast.LENGTH_LONG).show();
            pendingReminderTime=null;pendingReminderTask=null;
        }else if(request==REQUEST_STORAGE){
            if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED) enqueueDownload(pendingUrl,pendingName,null,pendingReferer,pendingMime);
            else Toast.makeText(this,"لم تمنح إذن حفظ الملف.",Toast.LENGTH_LONG).show();
            pendingUrl=null;pendingName=null;pendingReferer=null;pendingMime=null;
        }
    }

    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==REQUEST_OPEN_BACKUP&&fileChooserCallback!=null){
            Uri[] uris=result==RESULT_OK&&data!=null?new Uri[]{data.getData()}:null;
            fileChooserCallback.onReceiveValue(uris);fileChooserCallback=null;
        }else if(request==REQUEST_SAVE_BACKUP&&result==RESULT_OK&&data!=null&&pendingExportBytes!=null){
            try(OutputStream output=getContentResolver().openOutputStream(data.getData())){output.write(pendingExportBytes);output.flush();}
            catch(Exception e){Toast.makeText(this,"تعذر حفظ النسخة.",Toast.LENGTH_LONG).show();}
            pendingExportBytes=null;
        }
    }

    @Override public void onBackPressed(){
        if(pdfPanel!=null&&pdfPanel.getVisibility()==View.VISIBLE){hidePdfReader();return;}
        if(sourcePanel!=null&&sourcePanel.getVisibility()==View.VISIBLE){
            if(sourceWebView!=null&&sourceWebView.canGoBack()) sourceWebView.goBack();
            else hideSource();
            return;
        }
        if(appWebView!=null) appWebView.evaluateJavascript("window.dispatchEvent(new Event('mutaqin-android-back'))",null);
        else super.onBackPressed();
    }

    @Override protected void onDestroy(){
        if(activeActivity==this)activeActivity=null;
        hidePdfReader();
        if(fileChooserCallback!=null) fileChooserCallback.onReceiveValue(null);
        if(sourceWebView!=null) sourceWebView.destroy();
        if(appWebView!=null){appWebView.removeJavascriptInterface("MutaqinAndroid");appWebView.destroy();}
        super.onDestroy();
    }
}