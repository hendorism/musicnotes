package com.musicnotes2027.keyboard;

import android.app.*;
import android.content.Intent;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private WebView editor;
    private byte[] pending;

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
        editor.setWebChromeClient(new WebChromeClient());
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

    private void message(String text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }

    public class Exporter {
        @JavascriptInterface public void save(String name, String encoded) {
            boolean midi = "score.mid".equals(name);
            if (!midi && !"score.musicxml".equals(name)) return;
            byte[] data = Base64.decode(encoded, Base64.DEFAULT);
            runOnUiThread(() -> {
                if (pending != null) return;
                pending = data;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(midi ? "audio/midi" : "application/vnd.recordare.musicxml+xml")
                    .putExtra(Intent.EXTRA_TITLE, name);
                try { startActivityForResult(intent, 1); }
                catch (android.content.ActivityNotFoundException e) {
                    pending = null;
                    message("No file picker available");
                }
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent intent) {
        super.onActivityResult(request, result, intent);
        if (request != 1) return;
        byte[] data = pending;
        pending = null;
        if (result != RESULT_OK || intent == null || intent.getData() == null) return;
        if (data == null) { message("Please export again"); return; }
        new Thread(() -> {
            try (OutputStream out = getContentResolver().openOutputStream(intent.getData(), "wt")) {
                if (out == null) throw new IOException();
                out.write(data);
            } catch (IOException | SecurityException e) {
                runOnUiThread(() -> message("Could not save score"));
                return;
            }
            runOnUiThread(() -> message("Score saved"));
        }).start();
    }
}

