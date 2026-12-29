package com.amherstrun.game;

import android.app.Activity;
import android.os.Bundle;
import android.os.Build;
import android.os.Environment;
import android.content.ContentValues;
import android.content.DialogInterface;
import android.net.Uri;
import android.graphics.Color;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import android.app.AlertDialog;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.ByteArrayInputStream;
import java.util.Collections;

/** Offline HTTPS-origin asset host. No Internet permission, external navigation or file URL access. */
public final class MainActivity extends Activity {
    private static final String HOST = "amherst.local";
    private static final String START = "https://" + HOST + "/index.html?mobile=1";
    private WebView web;
    private AndroidGamepad gamepad;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        immersive();
        gamepad = new AndroidGamepad(this);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(23,36,33));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setBlockNetworkLoads(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Downloads(), "AmherstDownloads");
        web.addJavascriptInterface(gamepad, "AmherstGamepad");
        web.setFocusableInTouchMode(true);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !trusted(request.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!trusted(url)) return error(403, "Forbidden");
                String path = url.getPath();
                if(path==null || path.indexOf("..")>=0 || path.indexOf('\\')>=0) return error(400,"Bad Request");
                if(path.equals("/")) path="/index.html";
                try {
                    InputStream in = getAssets().open("game"+path);
                    String mime = mime(path);
                    return new WebResourceResponse(mime, mime.startsWith("text/") || mime.contains("json") || mime.contains("javascript") ? "UTF-8" : null, 200, "OK",
                        Collections.singletonMap("Cache-Control","public, max-age=86400"), in);
                } catch(Exception e) { return error(404,"Not Found"); }
            }
        });
        setContentView(web);
        web.requestFocus();
        web.loadUrl(START);
    }
    private static boolean trusted(Uri u) {
        return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPort()==-1 && u.getUserInfo()==null;
    }
    private static String mime(String p) {
        if(p.endsWith(".html")) return "text/html";
        if(p.endsWith(".js")) return "application/javascript";
        if(p.endsWith(".css")) return "text/css";
        if(p.endsWith(".json")) return "application/json";
        if(p.endsWith(".png")) return "image/png";
        if(p.endsWith(".jpg")) return "image/jpeg";
        if(p.endsWith(".svg")) return "image/svg+xml";
        if(p.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }
    private static WebResourceResponse error(int code, String reason) {
        return new WebResourceResponse("text/plain","UTF-8",code,reason,Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }
    @Override public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if(gamepad!=null)gamepad.resetInput(); if(focus) immersive(); }
    @Override public boolean dispatchKeyEvent(KeyEvent event){if(gamepad!=null&&gamepad.key(event))return true;return super.dispatchKeyEvent(event);}
    @Override public boolean dispatchGenericMotionEvent(MotionEvent event){if(gamepad!=null&&gamepad.motion(event))return true;return super.dispatchGenericMotionEvent(event);}
    @Override protected void onPause(){ if(gamepad!=null)gamepad.pause(); if(web!=null){web.onPause();web.pauseTimers();} super.onPause(); }
    @Override protected void onResume(){super.onResume();if(gamepad!=null)gamepad.resume();if(web!=null){web.resumeTimers();web.onResume();}immersive();}
    @Override public void onBackPressed(){new AlertDialog.Builder(this).setTitle("Leave Amherst?")
        .setMessage("Your field guide discoveries are saved on this device.").setNegativeButton("Keep exploring",null)
        .setPositiveButton("Exit", new DialogInterface.OnClickListener(){ public void onClick(DialogInterface dialog,int which){finish();}}).show();}
    @Override protected void onDestroy(){if(gamepad!=null){gamepad.release();gamepad=null;}if(web!=null){web.removeJavascriptInterface("AmherstGamepad");web.removeJavascriptInterface("AmherstDownloads");web.destroy();web=null;}super.onDestroy();}
    private final class Downloads {
        @JavascriptInterface public void save(String name,String encoded,String type) {
            if(name==null || encoded==null || encoded.length()>24_000_000 || !name.matches("amherst-[A-Za-z0-9_.-]+\\.(png|json)")) return;
            if(!("image/png".equals(type) && name.endsWith(".png")) && !("application/json".equals(type) && name.endsWith(".json"))) return;
            Uri destination=null;
            try {
                byte[] bytes=Base64.decode(encoded,Base64.DEFAULT);
                if(Build.VERSION.SDK_INT>=29) {
                    ContentValues values=new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME,name);
                    values.put(MediaStore.Downloads.MIME_TYPE,type);
                    values.put(MediaStore.Downloads.RELATIVE_PATH,Environment.DIRECTORY_DOWNLOADS+"/Amherst Run");
                    values.put(MediaStore.Downloads.IS_PENDING,1);
                    destination=getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI,values);
                    if(destination==null)throw new IllegalStateException("No output URI");
                    try(OutputStream o=getContentResolver().openOutputStream(destination)){if(o==null)throw new IllegalStateException("No output stream");o.write(bytes);}
                    values.clear();values.put(MediaStore.Downloads.IS_PENDING,0);getContentResolver().update(destination,values,null,null);
                } else {
                    File dir=getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if(dir==null)throw new IllegalStateException("Storage unavailable");
                    try(FileOutputStream o=new FileOutputStream(new File(dir,name))){o.write(bytes);}
                }
                runOnUiThread(new Runnable(){public void run(){Toast.makeText(MainActivity.this,"Saved "+name,Toast.LENGTH_LONG).show();}});
            } catch(Exception e) {if(destination!=null)getContentResolver().delete(destination,null,null);runOnUiThread(new Runnable(){public void run(){Toast.makeText(MainActivity.this,"Unable to save file",Toast.LENGTH_SHORT).show();}});}
        }
    }
}
