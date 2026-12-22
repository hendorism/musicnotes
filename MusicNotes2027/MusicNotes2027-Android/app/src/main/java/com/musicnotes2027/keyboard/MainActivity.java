package com.musicnotes2027.keyboard;

import android.app.*;
import android.content.Intent;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.*;

import java.io.*;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private WebView editor;
    private byte[] pending;
    private ValueCallback<android.net.Uri[]> fileChoice;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        editor = new WebView(this);
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.addView(editor);
        frame.setOnApplyWindowInsetsListener((view, insets) -> {
            android.graphics.Insets bars = android.os.Build.VERSION.SDK_INT >= 30
                ? insets.getInsets(android.view.WindowInsets.Type.systemBars()
                    | android.view.WindowInsets.Type.displayCutout() | android.view.WindowInsets.Type.ime())
                : null;
            if (bars != null) view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return insets;
        });
        setContentView(frame);
        WebSettings settings = editor.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        editor.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<android.net.Uri[]> callback,
                                                        FileChooserParams params) {
                if (fileChoice != null) fileChoice.onReceiveValue(null);
                fileChoice = callback;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), 2);
                } catch (android.content.ActivityNotFoundException e) {
                    fileChoice = null;
                    callback.onReceiveValue(null);
                }
                return true;
            }
        });
        editor.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true;
            }
        });
        editor.addJavascriptInterface(new Exporter(), "AndroidSave");
        try (InputStream input = getAssets().open("index.html")) {
            ByteArrayOutputStream page = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = input.read(buf)) != -1) page.write(buf, 0, n);
            editor.loadDataWithBaseURL("https://appassets.androidplatform.net/",
                new String(page.toByteArray(), StandardCharsets.UTF_8), "text/html", "UTF-8", null);
        } catch (IOException e) { throw new IllegalStateException(e); }
    }


    private void fileResult(String path, String error) {
        String p = path == null ? "null" : org.json.JSONObject.quote(path);
        String e = error == null ? "null" : org.json.JSONObject.quote(error);
        editor.evaluateJavascript("window.musicNotesFileResult?.(" + p + "," + e + ")", null);
    }

    public class Exporter {
        @JavascriptInterface public void save(String name, String encoded) {
            if (name == null || !name.matches("[^/\\\\:]{1,120}\\.(mid|musicxml|wav|musicnotes)")) return;
            String mime = name.endsWith(".mid") ? "audio/midi" :
                name.endsWith(".wav") ? "audio/wav" :
                name.endsWith(".musicxml") ? "application/vnd.recordare.musicxml+xml" : "application/octet-stream";
            byte[] data = Base64.decode(encoded, Base64.DEFAULT);
            runOnUiThread(() -> {
                if (pending != null) return;
                pending = data;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mime)
                    .putExtra(Intent.EXTRA_TITLE, name);
                try { startActivityForResult(intent, 1); }
                catch (android.content.ActivityNotFoundException e) {
                    pending = null;
                    fileResult(null, "No file picker available");
                }
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent intent) {
        super.onActivityResult(request, result, intent);
        if (request == 2 && fileChoice != null) {
            fileChoice.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, intent));
            fileChoice = null;
            return;
        }
        if (request != 1) return;
        byte[] data = pending;
        pending = null;
        if (result != RESULT_OK || intent == null || intent.getData() == null) { fileResult(null, null); return; }
        if (data == null) { fileResult(null, "Please export again"); return; }
        new Thread(() -> {
            try (OutputStream out = getContentResolver().openOutputStream(intent.getData(), "wt")) {
                if (out == null) throw new IOException();
                out.write(data);
            } catch (IOException | SecurityException e) {
                runOnUiThread(() -> fileResult(null, "Could not save score"));
                return;
            }
            runOnUiThread(() -> fileResult(intent.getData().toString(), null));
        }).start();
    }
}

