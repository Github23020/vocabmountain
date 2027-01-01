package io.github.github23020.wordpeak;

import android.app.Activity;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.IOException;
import java.util.Locale;

/** Shows the website from the files packed inside the app. */
public class MainActivity extends Activity {
  // An address Google reserves for files inside an app. Progress is stored under it, so never change it.
  private static final String HOME = "https://appassets.androidplatform.net/";

  private WebView web;
  private TextToSpeech voice;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    voice = new TextToSpeech(this, null);

    web = new WebView(this);
    WebSettings settings = web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    web.setWebViewClient(new PackedFiles());
    web.addJavascriptInterface(new Bridge(), "WordPeakApp");

    FrameLayout page = new FrameLayout(this);
    page.setBackgroundColor(getColor(R.color.canvas));
    page.addView(web);
    FrameLayout screen = new FrameLayout(this);
    screen.setBackgroundColor(getColor(R.color.accent));
    screen.addView(page);
    // From Android 15 apps draw behind the system bars, so leave room for them and for the keyboard.
    if (Build.VERSION.SDK_INT >= 35) {
      screen.setOnApplyWindowInsetsListener((view, insets) -> {
        Insets room = insets.getInsets(
            WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
        screen.setPadding(room.left, room.top, room.right, 0);
        page.setPadding(0, 0, 0, room.bottom);
        return WindowInsets.CONSUMED;
      });
    }
    setContentView(screen);
    web.loadUrl(HOME + "index.html");
  }

  @Override
  protected void onDestroy() {
    voice.shutdown();
    web.destroy();
    super.onDestroy();
  }

  /** Lets the page speak, which Android's built-in browser view cannot do by itself. */
  private class Bridge {
    @JavascriptInterface
    public void speak(String text, float rate) {
      voice.setLanguage(Locale.US);
      voice.setSpeechRate(rate);
      voice.speak(text, TextToSpeech.QUEUE_FLUSH, null, null);
    }
  }

  private class PackedFiles extends WebViewClient {
    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
      String url = request.getUrl().toString();
      if (!url.startsWith(HOME)) return null;
      String path = request.getUrl().getPath().substring(1);
      try {
        return new WebResourceResponse(typeOf(path), "utf-8", getAssets().open(path));
      } catch (IOException missing) {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
      }
    }

    private String typeOf(String path) {
      switch (path.substring(path.lastIndexOf('.') + 1)) {
        case "html": return "text/html";
        case "js": return "text/javascript";
        case "css": return "text/css";
        case "svg": return "image/svg+xml";
        case "png": return "image/png";
        case "woff2": return "font/woff2";
        default: return "application/octet-stream";
      }
    }
  }
}
