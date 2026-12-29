package app.flint.built;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.File;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

/** Runs app.html and does the three things a web page cannot do alone: keep its data, get it back, save a PDF. */
public class MainActivity extends Activity {
    private static final int PHOTOS = 1, SAVE = 2;
    private WebView web;
    private ValueCallback<Uri[]> picking;
    private byte[] pdf;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.addJavascriptInterface(new Device(), "FlintDevice");
        web.setWebViewClient(new WebViewClient() {
            // The page stays inside the app.
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return true; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            // ponytail: picks saved photos only. Add a camera intent with a FileProvider to shoot from inside the app.
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> done, FileChooserParams params) {
                if (picking != null) picking.onReceiveValue(null);
                picking = done;
                startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("image/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE), PHOTOS);
                return true;
            }
        });
        // Android 15 draws apps under the system bars, so step out from under them and the keyboard.
        web.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 35) {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                ((android.view.View) view.getParent()).setPadding(i.left, i.top, i.right, i.bottom);
            }
            return insets;
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/app.html");
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PHOTOS && picking != null) {
            Uri[] picked = null;
            if (result == RESULT_OK && data != null) {
                ClipData many = data.getClipData();
                if (many != null) {
                    picked = new Uri[many.getItemCount()];
                    for (int i = 0; i < picked.length; i++) picked[i] = many.getItemAt(i).getUri();
                } else if (data.getData() != null) picked = new Uri[] { data.getData() };
            }
            picking.onReceiveValue(picked);
            picking = null;
        } else if (request == SAVE && result == RESULT_OK && data != null && data.getData() != null && pdf != null) {
            try (OutputStream out = getContentResolver().openOutputStream(data.getData())) { out.write(pdf); }
            catch (Exception e) { Toast.makeText(this, "The PDF was not saved. Try again.", Toast.LENGTH_LONG).show(); }
        }
    }

    private class Device {
        private File file(String name) { return new File(getFilesDir(), name); }

        @JavascriptInterface public synchronized String kept() {
            try { return new String(Files.readAllBytes(file("data.json").toPath()), StandardCharsets.UTF_8); }
            catch (Exception e) { return null; }
        }

        @JavascriptInterface public synchronized void keep(String json) {
            try {
                // Write beside it, then swap, so a crash halfway cannot lose the old data.
                Files.write(file("data.new").toPath(), json.getBytes(StandardCharsets.UTF_8));
                Files.move(file("data.new").toPath(), file("data.json").toPath(), StandardCopyOption.REPLACE_EXISTING);
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "The last change was not saved.", Toast.LENGTH_LONG).show());
            }
        }

        @JavascriptInterface public void pdf(String name, String base64) {
            runOnUiThread(() -> {
                pdf = Base64.decode(base64, Base64.DEFAULT);
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/pdf").putExtra(Intent.EXTRA_TITLE, name + ".pdf"), SAVE);
            });
        }
    }
}
