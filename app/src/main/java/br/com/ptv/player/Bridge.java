package br.com.ptv.player;

import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;

import br.com.ptv.player.core.Catalog;

/** O que a interface (www/js) pode pedir ao Android. Ver CONTRATO.md. */
public class Bridge {
    private final MainActivity act;
    private final App app;

    Bridge(MainActivity act) { this.act = act; this.app = (App) act.getApplication(); }

    @JavascriptInterface public String getState() { return app.stateJson(); }

    @JavascriptInterface public void loadM3u(String name, String url) {
        url = url.trim();
        if (!url.contains("://")) url = "http://" + url;
        final String u = url, n = name.trim();
        act.runOnUiThread(() -> app.load(n.length() > 0 ? n : "Minha lista", u));
    }

    @JavascriptInterface public void loadXtream(String name, String server, String user, String pass) {
        String s = server.trim();
        if (!s.contains("://")) s = "http://" + s;
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        loadM3u(name, s + "/get.php?username=" + Uri.encode(user.trim()) + "&password=" + Uri.encode(pass.trim()) + "&type=m3u_plus&output=ts");
    }

    @JavascriptInterface public void reload() { act.runOnUiThread(() -> app.reload(false)); }
    @JavascriptInterface public void removeList() { act.runOnUiThread(app::remove); }

    @JavascriptInterface public String getCategories(String type) {
        Catalog c = app.catalog;
        return c == null ? "[]" : c.categoriesJson(type, app.user);
    }
    @JavascriptInterface public String getItems(String type, String cat, int offset, int limit) {
        Catalog c = app.catalog;
        return c == null ? "{\"total\":0,\"items\":[]}" : c.itemsJson(type, cat, offset, limit, app.user);
    }
    @JavascriptInterface public String getSeries(int id) {
        Catalog c = app.catalog;
        return c == null ? "null" : c.seriesJson(id, app.user);
    }
    @JavascriptInterface public String search(String text, int limit) {
        Catalog c = app.catalog;
        return c == null ? "[]" : c.searchJson(text, limit, app.user);
    }
    @JavascriptInterface public boolean toggleFav(String type, int id) {
        Catalog c = app.catalog;
        if (c == null) return false;
        boolean on = c.toggleFav(type, id, app.user);
        app.saveUser();
        return on;
    }
    @JavascriptInterface public void play(String type, int id, String cat) {
        act.runOnUiThread(() -> {
            if (act.playing) return;
            act.playing = true;
            act.startActivity(new Intent(act, PlayerActivity.class)
                    .putExtra("type", type).putExtra("id", id).putExtra("cat", cat == null ? "" : cat));
        });
    }
    @JavascriptInterface public void showKeyboard() { act.runOnUiThread(act::showKeyboard); }
    @JavascriptInterface public void exit() { act.runOnUiThread(act::finish); }
}
