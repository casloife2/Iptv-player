package br.com.ptv.player;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.UiModeManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.os.Bundle;
import android.view.KeyCharacterMap;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;

/** Tela principal: mostra a interface local e repassa o controle remoto para ela. */
public class MainActivity extends Activity {
    private static final String HOME = "file:///android_asset/www/index.html";
    private WebView web;
    private boolean ready, okDown, held;

    static boolean isTv(Context c) {
        UiModeManager m = (UiModeManager) c.getSystemService(UI_MODE_SERVICE);
        PackageManager p = c.getPackageManager();
        return m.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION
                || p.hasSystemFeature(PackageManager.FEATURE_LEANBACK)
                || !p.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN);
    }

    static void immersive(Activity a) {
        a.getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    static void useCutout(Activity a) {
        if (android.os.Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = a.getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            a.getWindow().setAttributes(p);
        }
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        useCutout(this);
        try { open(); }
        catch (RuntimeException e) { needWebView(); } // aparelho sem Android System WebView
    }

    private void needWebView() {
            if (web != null) { web.destroy(); web = null; }
            TextView t = new TextView(this);
            t.setText("O PTV Player precisa do \"Android System WebView\" atualizado. Instale ou atualize esse componente e abra o PTV Player de novo.");
            t.setTextSize(20);
            t.setPadding(64, 64, 64, 64);
            setContentView(t);
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void open() {
        ready = false;
        web = new WebView(this);
        web.setBackgroundColor(getResources().getColor(R.color.bg));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true); // a própria interface; páginas de fora nunca são abertas
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView v, String url) {
                // WebView antigo demais não entende a interface: avisa em vez de ficar com a tela vazia
                v.evaluateJavascript("!!window.ptvKey", r -> { if (v != web) return; if ("true".equals(r)) ready = true; else needWebView(); });
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // pouca memória: recria a tela em vez de fechar o app
                v.destroy();
                web = null;
                recreate();
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(this), "PTV");
        setContentView(web);
        ((App) getApplication()).listener = (name, json) -> runOnUiThread(() -> js("window.ptvEvent&&ptvEvent('" + name + "'," + json + ")"));
        web.loadUrl(HOME);
        web.requestFocus();
    }

    private void js(String code) { if (web != null && ready) web.evaluateJavascript(code, null); }
    private void key(String k) { js("window.ptvKey&&ptvKey('" + k + "')"); }

    void showKeyboard() {
        if (web == null) return;
        // nada de requestFocus() aqui: no WebView isso devolve o foco ao primeiro botão da página
        web.postDelayed(() -> {
            if (web != null) ((InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).showSoftInput(web, 0);
        }, 120);
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        if (web == null) return super.dispatchKeyEvent(e);
        int c = e.getKeyCode();
        boolean down = e.getAction() == KeyEvent.ACTION_DOWN;
        boolean enter = c == KeyEvent.KEYCODE_ENTER || c == KeyEvent.KEYCODE_NUMPAD_ENTER;
        // Enter vindo do teclado da tela vai para o campo de texto
        if (enter && e.getDeviceId() == KeyCharacterMap.VIRTUAL_KEYBOARD) return super.dispatchKeyEvent(e);
        if (enter || c == KeyEvent.KEYCODE_DPAD_CENTER || c == KeyEvent.KEYCODE_BUTTON_A) {
            if (down && e.getRepeatCount() == 0) { okDown = true; held = false; }
            else if (down && okDown && !held && e.getEventTime() - e.getDownTime() > 550) { held = true; key("hold"); }
            else if (!down) { if (okDown && !held) key("ok"); okDown = false; }
            return true;
        }
        String k = c == KeyEvent.KEYCODE_DPAD_UP ? "up" : c == KeyEvent.KEYCODE_DPAD_DOWN ? "down"
                : c == KeyEvent.KEYCODE_DPAD_LEFT ? "left" : c == KeyEvent.KEYCODE_DPAD_RIGHT ? "right"
                : c == KeyEvent.KEYCODE_MENU ? "menu" : null;
        if (k != null) { if (down) key(k); return true; }
        return super.dispatchKeyEvent(e);
    }

    @SuppressLint("GestureBackNavigation")
    @Override public void onBackPressed() {
        if (web != null && ready) key("back"); else super.onBackPressed();
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(this); }

    private boolean paused;
    @Override protected void onPause() { super.onPause(); paused = true; if (web != null) web.onPause(); }
    @Override protected void onResume() {
        super.onResume();
        immersive(this);
        if (web != null) web.onResume();
        if (paused) js("window.ptvEvent&&ptvEvent('resume',{})");
        paused = false;
        playing = false;
        ((App) getApplication()).refreshIfOld();
    }
    /** evita abrir dois players com OK duplo. */
    boolean playing;
    @Override protected void onDestroy() {
        if (isFinishing()) ((App) getApplication()).listener = null;
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
