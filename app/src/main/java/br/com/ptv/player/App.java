package br.com.ptv.player;

import android.app.Application;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.UnknownHostException;
import java.net.SocketTimeoutException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import br.com.ptv.player.core.Catalog;
import br.com.ptv.player.core.Txt;
import br.com.ptv.player.core.UserData;

/** Guarda a lista em uso e cuida de baixar, salvar e reler. */
public class App extends Application {
    static final String AGENT = "PTVPlayer/1.0 (Android)";
    private static final long STALE = 6 * 3600 * 1000L, RETRY = 30 * 60 * 1000L;

    interface Listener { void event(String name, String json); }

    volatile Catalog catalog;
    volatile boolean loading;
    volatile Listener listener;
    UserData user;
    private SharedPreferences prefs;
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private final ExecutorService disk = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    /** muda a cada troca/remoção, para um download antigo não gravar por cima. */
    private volatile int turn;

    @Override public void onCreate() {
        super.onCreate();
        prefs = getSharedPreferences("ptv", MODE_PRIVATE);
        user = UserData.read(prefs.getString("user", ""));
        if (hasSaved()) openSaved();
    }

    private File saved() { return new File(getFilesDir(), "lista.m3u"); }
    private boolean hasSaved() { return prefs.getString("url", "").length() > 0 && saved().exists(); }

    private void openSaved() {
        loading = true;
        final int t = turn;
        work.execute(() -> {
            try (InputStream in = new FileInputStream(saved())) {
                Catalog c = Catalog.parse(in, n -> progress(t, n));
                if (t != turn) return;
                catalog = c;
                loading = false;
                emit("ready", stateJson());
                main.post(this::refreshIfOld);
            } catch (IOException | RuntimeException | OutOfMemoryError e) {
                if (t != turn) return;
                main.post(() -> { if (t == turn) reload(false); });
            }
        });
    }

    /** os jogos mudam todo dia: baixa de novo se virou o dia ou passaram 6 h. Chamado ao abrir e ao voltar para o app. */
    void refreshIfOld() {
        if (catalog == null || loading) return;
        long now = System.currentTimeMillis(), at = prefs.getLong("at", 0);
        java.util.Calendar a = java.util.Calendar.getInstance(), b = java.util.Calendar.getInstance();
        a.setTimeInMillis(at);
        boolean otherDay = a.get(java.util.Calendar.DAY_OF_YEAR) != b.get(java.util.Calendar.DAY_OF_YEAR);
        if ((!otherDay && Math.abs(now - at) < STALE) || (lastAuto > 0 && android.os.SystemClock.elapsedRealtime() - lastAuto < RETRY)) return;
        lastAuto = android.os.SystemClock.elapsedRealtime();
        reload(true);
    }
    private long lastAuto;
    private volatile HttpURLConnection connection;
    private void cancelDownload() {
        final HttpURLConnection c = connection;
        if (c != null) disk.execute(c::disconnect);
    }

    void load(String name, String url) { download(name, url, false); }

    /** quiet: atualização automática, sem mostrar erro se o servidor estiver fora. */
    void reload(boolean quiet) {
        String url = prefs.getString("url", "");
        if (url.length() > 0) download(prefs.getString("name", ""), url, quiet);
    }

    private void download(String name, String url, boolean quiet) {
        final int t = ++turn;
        cancelDownload();
        if (!quiet) loading = true;
        work.execute(() -> {
            if (t != turn) return;
            File tmp = new File(getFilesDir(), "nova.m3u");
            String fail;
            try {
                Catalog c = fetch(url, tmp, t, quiet);
                if (t != turn) return;
                if (c.items.isEmpty()) fail = "O endereço respondeu, mas não enviou uma lista M3U com canais. Confira o link, o usuário e a senha.";
                else if (!tmp.renameTo(saved())) fail = "Não deu para salvar a lista. Veja se há espaço livre no aparelho.";
                else {
                    prefs.edit().putString("name", name).putString("url", url).putLong("at", System.currentTimeMillis()).apply();
                    catalog = c;
                    loading = false;
                    emit("ready", stateJson());
                    return;
                }
            } catch (UnknownHostException e) { fail = "Servidor não encontrado. Confira o endereço e a internet do aparelho.";
            } catch (SocketTimeoutException e) { fail = "O servidor demorou demais para responder. Tente de novo.";
            } catch (HttpError e) {
                fail = e.code == 401 || e.code == 403 ? "O servidor recusou o acesso (erro " + e.code + "). Confira usuário e senha."
                        : "O servidor respondeu com erro " + e.code + ".";
            } catch (OutOfMemoryError e) { fail = "A lista é grande demais para a memória deste aparelho.";
            } catch (IOException | RuntimeException e) { fail = "Não deu para baixar a lista. Confira o link e a internet.";
            } finally { tmp.delete(); }
            if (t != turn) return;
            loading = false;
            if (!quiet) emit("error", "{\"message\":" + Txt.quote(fail) + "}");
        });
    }

    private static final class HttpError extends IOException {
        final int code;
        HttpError(int code) { this.code = code; }
    }

    private Catalog fetch(String address, File out, int t, boolean quiet) throws IOException {
        URL url = new URL(address);
        for (int hop = 0; hop < 6; hop++) {
            if (!url.getProtocol().equals("http") && !url.getProtocol().equals("https")) throw new IOException("protocolo");
            HttpURLConnection c = (HttpURLConnection) url.openConnection();
            connection = c;
            try {
                if (t != turn) throw new IOException("cancelado");
                c.setInstanceFollowRedirects(false); // o Android não segue http -> https sozinho
                c.setConnectTimeout(20000);
                c.setReadTimeout(90000);
                c.setRequestProperty("User-Agent", AGENT);
                int code = c.getResponseCode();
                if (code >= 300 && code < 400 && c.getHeaderField("Location") != null) {
                    url = new URL(url, c.getHeaderField("Location"));
                    continue;
                }
                if (code != 200) throw new HttpError(code);
                try (OutputStream o = new FileOutputStream(out);
                     InputStream in = new Tee(new BufferedInputStream(c.getInputStream(), 1 << 16), o)) {
                    return Catalog.parse(in, n -> { if (!quiet) progress(t, n); });
                }
            } finally { connection = null; c.disconnect(); }
        }
        throw new IOException("redirecionamentos demais");
    }

    /** Lê e grava no arquivo ao mesmo tempo. */
    private static final class Tee extends FilterInputStream {
        private final OutputStream out;
        Tee(InputStream in, OutputStream out) { super(in); this.out = out; }
        @Override public int read() throws IOException { int b = in.read(); if (b >= 0) out.write(b); return b; }
        @Override public int read(byte[] b, int o, int l) throws IOException { int n = in.read(b, o, l); if (n > 0) out.write(b, o, n); return n; }
    }

    void remove() {
        turn++;
        cancelDownload();
        catalog = null;
        loading = false;
        prefs.edit().remove("url").remove("name").remove("at").apply();
        work.execute(() -> { if (prefs.getString("url", "").length() == 0) saved().delete(); });
        emit("ready", stateJson());
    }

    void saveUser() { disk.execute(() -> prefs.edit().putString("user", user.write()).commit()); }

    private void progress(int t, int n) { if (t == turn) emit("progress", "{\"count\":" + n + "}"); }

    void emit(String name, String json) { Listener l = listener; if (l != null) l.event(name, json); }

    String stateJson() {
        Catalog c = catalog;
        StringBuilder b = new StringBuilder("{\"hasList\":").append(c != null || (loading && hasSaved())).append(",\"loading\":").append(loading).append(",\"listName\":");
        Txt.str(b, prefs.getString("name", ""));
        b.append(",\"counts\":{");
        String[] types = {"live", "movie", "series", "sports"};
        for (int i = 0; i < 4; i++) b.append(i > 0 ? "," : "").append('"').append(types[i]).append("\":").append(c == null ? 0 : c.count(types[i]));
        return b.append("},\"updatedAt\":").append(prefs.getLong("at", 0)).append(",\"isTv\":").append(MainActivity.isTv(this))
                .append(",\"version\":").append(Txt.quote(version())).append(",\"sportsFallback\":").append(c != null && c.sportsFallback).append('}').toString();
    }

    private String version() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
        catch (android.content.pm.PackageManager.NameNotFoundException e) { return ""; }
    }
}
