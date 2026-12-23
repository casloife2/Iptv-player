package br.com.ptv.player;

import android.app.Activity;
import android.app.AlertDialog;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.BaseAdapter;
import android.widget.ListView;
import android.widget.SeekBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.OptIn;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.TrackSelectionOverride;
import androidx.media3.common.Tracks;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.AspectRatioFrameLayout;
import androidx.media3.ui.PlayerView;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import br.com.ptv.player.core.Catalog;
import br.com.ptv.player.core.Item;

/** Vídeo em tela cheia. Ao vivo: cima/baixo troca de canal, esquerda abre a lista. Filme/episódio: esquerda/direita avança. */
@OptIn(markerClass = UnstableApi.class)
public class PlayerActivity extends Activity {
    private static final int HIDE_MS = 5000, STEP_MS = 10000, MAX_RETRY = 3;

    private App app;
    private Catalog cat;
    private int[] queue;
    private int at;
    private boolean live;
    private String group = "";
    private ExoPlayer player;
    private DefaultHttpDataSource.Factory http;
    private boolean tryHls, played;
    private int steady;
    private int retries, fit;
    private long startAt;

    private PlayerView video;
    private View controls, error, time;
    private ListView channels;
    private TextView title, sub, now, total, pause, number, errorText;
    private SeekBar bar;
    private boolean dragging;
    private String digits = "";
    private final Handler h = new Handler(Looper.getMainLooper());

    private final Runnable hide = () -> showControls(false);
    private final Runnable retry = this::start;
    private final Runnable goNumber = this::jumpToNumber;
    private final Runnable tick = new Runnable() {
        int n;
        @Override public void run() {
            updateTime();
            if (++n % 15 == 0) savePosition();
            if (n % 60 == 0 && !live) app.saveUser(); // TV Box costuma ser desligada na tomada
            if (player != null && player.isPlaying() && ++steady == 10) retries = 0;
            h.postDelayed(this, 1000);
        }
    };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        MainActivity.useCutout(this);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        app = (App) getApplication();
        cat = app.catalog;
        String type = getIntent().getStringExtra("type");
        int id = b != null ? b.getInt("id") : getIntent().getIntExtra("id", -1);
        if (cat == null || type == null || id < 0 || id >= cat.items.size()) { finish(); return; }
        queue = cat.queue(type, id, getIntent().getStringExtra("cat"), app.user);
        for (int i = 0; i < queue.length; i++) if (queue[i] == id) { at = i; break; }
        live = cat.items.get(id).type == Item.LIVE;

        setContentView(R.layout.activity_player);
        video = findViewById(R.id.video);
        controls = findViewById(R.id.controles);
        error = findViewById(R.id.erro);
        errorText = findViewById(R.id.erro_texto);
        time = findViewById(R.id.tempo);
        channels = findViewById(R.id.canais);
        title = findViewById(R.id.titulo);
        sub = findViewById(R.id.sub);
        now = findViewById(R.id.agora);
        total = findViewById(R.id.total);
        pause = findViewById(R.id.pausa);
        number = findViewById(R.id.numero);
        bar = findViewById(R.id.barra);

        time.setVisibility(live ? View.GONE : View.VISIBLE);
        findViewById(R.id.vivo).setVisibility(live ? View.VISIBLE : View.GONE);
        boolean many = queue.length > 1;
        click(R.id.anterior, many, () -> move(-1));
        click(R.id.proximo, many, () -> move(1));
        click(R.id.lista, many, () -> showChannels(true));
        click(R.id.pausa, true, this::togglePause);
        click(R.id.audio, true, () -> chooseTrack(C.TRACK_TYPE_AUDIO));
        click(R.id.legenda, true, () -> chooseTrack(C.TRACK_TYPE_TEXT));
        click(R.id.tela, true, this::nextFit);
        click(R.id.voltar, true, this::finish);
        click(R.id.erro_botao, true, () -> { retries = 0; start(); });
        video.setOnClickListener(v -> {
            if (channels.getVisibility() == View.VISIBLE) showChannels(false);
            else showControls(controls.getVisibility() != View.VISIBLE);
        });
        controls.setOnClickListener(v -> showControls(false));

        bar.setMax(1000);
        bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar s, int p, boolean user) {
                if (user && dragging && player != null) now.setText(clock(p * Math.max(0, player.getDuration()) / 1000));
            }
            @Override public void onStartTrackingTouch(SeekBar s) { dragging = true; h.removeCallbacks(hide); }
            @Override public void onStopTrackingTouch(SeekBar s) {
                dragging = false;
                if (player != null && player.getDuration() > 0) player.seekTo(s.getProgress() * player.getDuration() / 1000);
                showControls(true);
            }
        });
        channels.setAdapter(new BaseAdapter() {
            @Override public int getCount() { return queue.length; }
            @Override public Object getItem(int p) { return queue[p]; }
            @Override public long getItemId(int p) { return queue[p]; }
            @Override public View getView(int p, View v, ViewGroup parent) {
                TextView t = (TextView) (v != null ? v : getLayoutInflater().inflate(R.layout.linha_canal, parent, false));
                Item it = cat.items.get(queue[p]);
                t.setText(live ? it.num + "   " + it.name : it.name);
                t.setActivated(p == at);
                return t;
            }
        });
        channels.setOnItemClickListener((l, v, p, i) -> { showChannels(false); if (p != at) go(p); });
    }

    private void click(int id, boolean visible, Runnable r) {
        View v = findViewById(id);
        v.setVisibility(visible ? View.VISIBLE : View.GONE);
        v.setOnClickListener(x -> r.run());
    }

    @Override protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        if (queue != null) b.putInt("id", queue[at]);
    }

    // ---------- reprodução ----------

    private Item item() { return cat.items.get(queue[at]); }

    @Override protected void onStart() {
        super.onStart();
        if (queue == null) return;
        http = new DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true)
                .setConnectTimeoutMs(15000).setReadTimeoutMs(20000);
        player = new ExoPlayer.Builder(this, new DefaultRenderersFactory(this).setEnableDecoderFallback(true))
                .setMediaSourceFactory(new DefaultMediaSourceFactory(new DefaultDataSource.Factory(this, http)))
                .setLoadControl(new DefaultLoadControl.Builder().setBufferDurationsMs(15000, 50000, 1500, 4000).build())
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), true)
                .setSeekBackIncrementMs(STEP_MS).setSeekForwardIncrementMs(STEP_MS)
                .build();
        player.addListener(new Player.Listener() {
            @Override public void onPlaybackStateChanged(int s) {
                if (s == Player.STATE_READY) { played = true; error.setVisibility(View.GONE); }
                if (s == Player.STATE_ENDED) ended();
            }
            @Override public void onPlayWhenReadyChanged(boolean play, int why) { pause.setText(play ? R.string.pausar : R.string.continuar); }
            @Override public void onPlayerError(PlaybackException e) { failed(e); }
        });
        video.setPlayer(player);
        open();
        h.post(tick);
    }

    @Override protected void onStop() {
        super.onStop();
        h.removeCallbacksAndMessages(null);
        if (player != null) {
            savePosition();
            app.saveUser();
            video.setPlayer(null);
            player.release();
            player = null;
        }
    }

    /** começa o item atual do zero (canal novo, episódio novo, volta ao app). */
    private void open() {
        Item it = item();
        tryHls = false;
        played = false;
        steady = 0;
        retries = 0;
        startAt = 0;
        app.user.seen(it.key);
        app.saveUser();
        if (it.type == Item.EPISODE) app.user.seen(cat.series.get(it.series).key);
        if (!live) {
            double f = app.user.fraction(it.key);
            long p = app.user.position(it.key);
            if (p > 30000 && f < 0.95) {
                startAt = p;
                Toast.makeText(this, "Continuando de " + clock(p), Toast.LENGTH_SHORT).show();
            }
        }
        title.setText(live ? it.num + "  " + it.name : it.name);
        group = cat.groups.get(it.group);
        sub.setText(group);
        showControls(true);
        // espera um instante: passando canais depressa, só o último abre conexão no servidor
        player.stop();
        error.setVisibility(View.GONE);
        h.removeCallbacks(retry);
        h.postDelayed(retry, 250);
    }

    private void start() {
        if (player == null) return;
        h.removeCallbacks(retry);
        error.setVisibility(View.GONE);
        Item it = item();
        http.setUserAgent(it.userAgent != null ? it.userAgent : App.AGENT);
        MediaItem.Builder m = new MediaItem.Builder().setUri(Uri.parse(it.url()));
        if (tryHls) m.setMimeType(MimeTypes.APPLICATION_M3U8);
        if (startAt > 0) player.setMediaItem(m.build(), startAt); else player.setMediaItem(m.build());
        player.prepare();
        player.setPlayWhenReady(true);
    }

    private void failed(PlaybackException e) {
        int c = e.errorCode;
        steady = 0;
        if (c == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW) { player.seekToDefaultPosition(); player.prepare(); return; }
        if (!live && player.getCurrentPosition() > 0) startAt = player.getCurrentPosition();
        // endereço sem extensão pode ser HLS
        if (!tryHls && !played && (c == PlaybackException.ERROR_CODE_PARSING_CONTAINER_UNSUPPORTED || c == PlaybackException.ERROR_CODE_PARSING_CONTAINER_MALFORMED)) {
            tryHls = true;
            start();
            return;
        }
        boolean refused = c == PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS || c == PlaybackException.ERROR_CODE_IO_FILE_NOT_FOUND;
        boolean network = c >= 2000 && c < 3000 && !refused;
        // trocando de canal, o servidor pode ainda contar a conexão anterior
        if ((network || played || (refused && live && retries < 2)) && retries < MAX_RETRY) { retries++; h.removeCallbacks(retry); h.postDelayed(retry, 1500L * retries); return; }
        errorText.setText(refused ? "O servidor não liberou este conteúdo. Pode estar fora do ar ou com limite de telas."
                : network ? "Sem resposta do servidor. Confira a internet e tente de novo."
                : c >= 4000 && c < 5000 ? "Este aparelho não consegue reproduzir o formato deste vídeo."
                : "Não deu para abrir este vídeo.");
        showControls(false);
        error.setVisibility(View.VISIBLE);
        findViewById(R.id.erro_botao).requestFocus();
    }

    private void ended() {
        if (live) { if (retries < MAX_RETRY) { retries++; h.postDelayed(retry, 1500); } else showControls(true); return; }
        app.user.setProgress(item().key, 1, 1);
        if (item().type == Item.EPISODE && at + 1 < queue.length) go(at + 1);
        else finish();
    }

    private void savePosition() {
        if (live || queue == null || player == null || player.getPlaybackState() == Player.STATE_IDLE || player.getPlaybackState() == Player.STATE_ENDED) return;
        long d = player.getDuration(), p = player.getCurrentPosition();
        if (d > 0 && p > 5000) app.user.setProgress(item().key, p, d);
    }

    private void move(int d) {
        int n = queue.length;
        if (n < 2) return;
        if (!live && (at + d < 0 || at + d >= n)) return;
        go((at + d + n) % n);
    }

    private void go(int i) { savePosition(); at = i; open(); }

    private void seek(long ms) {
        if (player == null || !player.isCurrentMediaItemSeekable()) return;
        long d = player.getDuration();
        long p = Math.max(0, player.getCurrentPosition() + ms);
        player.seekTo(d > 0 ? Math.min(p, Math.max(0, d - 1000)) : p);
        showControls(true);
        updateTime();
    }

    private void togglePause() {
        if (player == null) return;
        boolean play = !player.getPlayWhenReady();
        if (play && live) player.seekToDefaultPosition();
        player.setPlayWhenReady(play);
        showControls(true);
    }

    // ---------- tela ----------

    private void showControls(boolean on) {
        h.removeCallbacks(hide);
        boolean was = controls.getVisibility() == View.VISIBLE;
        controls.setVisibility(on ? View.VISIBLE : View.GONE);
        if (!on) return;
        if (!was) { updateTime(); (!live ? bar : queue.length > 1 ? findViewById(R.id.lista) : pause).requestFocus(); }
        h.postDelayed(hide, HIDE_MS);
    }

    private void showChannels(boolean on) {
        if (on) {
            showControls(false);
            ((BaseAdapter) channels.getAdapter()).notifyDataSetChanged();
            channels.setVisibility(View.VISIBLE);
            channels.requestFocus();
            channels.setSelectionFromTop(at, channels.getHeight() > 0 ? channels.getHeight() / 3 : 200);
        } else channels.setVisibility(View.GONE);
    }

    private void updateTime() {
        if (live || player == null || dragging || controls.getVisibility() != View.VISIBLE) return;
        long d = player.getDuration(), p = player.getCurrentPosition();
        now.setText(clock(p));
        total.setText(d > 0 ? clock(d) : "");
        bar.setProgress(d > 0 ? (int) (p * 1000 / d) : 0);
        bar.setSecondaryProgress(d > 0 ? (int) (player.getBufferedPosition() * 1000 / d) : 0);
    }

    static String clock(long ms) {
        long s = Math.max(0, ms) / 1000;
        return s >= 3600 ? String.format(Locale.ROOT, "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60) : String.format(Locale.ROOT, "%02d:%02d", s / 60, s % 60);
    }

    private void nextFit() {
        int[] modes = {AspectRatioFrameLayout.RESIZE_MODE_FIT, AspectRatioFrameLayout.RESIZE_MODE_FILL, AspectRatioFrameLayout.RESIZE_MODE_ZOOM};
        String[] names = {"Original", "Esticar", "Zoom"};
        fit = (fit + 1) % 3;
        video.setResizeMode(modes[fit]);
        Toast.makeText(this, "Tela: " + names[fit], Toast.LENGTH_SHORT).show();
        showControls(true);
    }

    private void chooseTrack(int type) {
        if (player == null) return;
        List<String> names = new ArrayList<>();
        List<Tracks.Group> gs = new ArrayList<>();
        List<Integer> idx = new ArrayList<>();
        int sel = -1;
        boolean text = type == C.TRACK_TYPE_TEXT;
        if (text) { names.add("Sem legenda"); gs.add(null); idx.add(0); sel = 0; }
        for (Tracks.Group g : player.getCurrentTracks().getGroups()) {
            if (g.getType() != type) continue;
            for (int i = 0; i < g.length; i++) {
                if (!g.isTrackSupported(i)) continue;
                if (g.isTrackSelected(i)) sel = names.size();
                Format f = g.getTrackFormat(i);
                String n = f.label != null ? f.label : f.language != null && !f.language.equals("und")
                        ? new Locale(f.language).getDisplayLanguage(new Locale("pt", "BR")) : "Faixa " + (names.size() + (text ? 0 : 1));
                names.add(n);
                gs.add(g);
                idx.add(i);
            }
        }
        if (names.size() < 2) {
            Toast.makeText(this, text ? "Este vídeo não tem legenda" : "Só há uma opção de áudio", Toast.LENGTH_SHORT).show();
            showControls(true);
            return;
        }
        new AlertDialog.Builder(this).setTitle(text ? R.string.legenda : R.string.audio)
                .setSingleChoiceItems(names.toArray(new String[0]), sel, (dlg, which) -> {
                    dlg.dismiss();
                    if (player == null) return;
                    Tracks.Group g = gs.get(which);
                    if (g == null) player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon()
                            .setTrackTypeDisabled(type, true).build());
                    else player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon()
                            .setTrackTypeDisabled(type, false)
                            .setOverrideForType(new TrackSelectionOverride(g.getMediaTrackGroup(), idx.get(which))).build());
                }).show();
    }

    // ---------- controle remoto ----------

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        if (queue == null) return super.dispatchKeyEvent(e);
        int c = e.getKeyCode();
        boolean down = e.getAction() == KeyEvent.ACTION_DOWN;
        if (c == KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(e);

        if (c == KeyEvent.KEYCODE_CHANNEL_UP || c == KeyEvent.KEYCODE_MEDIA_NEXT || c == KeyEvent.KEYCODE_PAGE_UP) { if (down) move(1); return true; }
        if (c == KeyEvent.KEYCODE_CHANNEL_DOWN || c == KeyEvent.KEYCODE_MEDIA_PREVIOUS || c == KeyEvent.KEYCODE_PAGE_DOWN) { if (down) move(-1); return true; }
        if (c == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE || c == KeyEvent.KEYCODE_MEDIA_PLAY || c == KeyEvent.KEYCODE_MEDIA_PAUSE) {
            if (down && e.getRepeatCount() == 0 && player != null
                    && !(c == KeyEvent.KEYCODE_MEDIA_PLAY && player.getPlayWhenReady()) && !(c == KeyEvent.KEYCODE_MEDIA_PAUSE && !player.getPlayWhenReady())) togglePause();
            return true;
        }
        if (c == KeyEvent.KEYCODE_MEDIA_STOP) { if (down) finish(); return true; }
        if (!live && (c == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD || c == KeyEvent.KEYCODE_MEDIA_REWIND)) { if (down) seek(c == KeyEvent.KEYCODE_MEDIA_REWIND ? -30000 : 30000); return true; }
        if (live && c >= KeyEvent.KEYCODE_0 && c <= KeyEvent.KEYCODE_9) { if (down) digit(c - KeyEvent.KEYCODE_0); return true; }

        boolean lr = c == KeyEvent.KEYCODE_DPAD_LEFT || c == KeyEvent.KEYCODE_DPAD_RIGHT;
        if (channels.getVisibility() == View.VISIBLE) {
            if (lr) { if (down) showChannels(false); return true; }
            return super.dispatchKeyEvent(e);
        }
        if (error.getVisibility() == View.VISIBLE && !live) return super.dispatchKeyEvent(e);
        boolean ok = c == KeyEvent.KEYCODE_DPAD_CENTER || c == KeyEvent.KEYCODE_ENTER || c == KeyEvent.KEYCODE_NUMPAD_ENTER || c == KeyEvent.KEYCODE_BUTTON_A;
        if (error.getVisibility() == View.VISIBLE && ok) return super.dispatchKeyEvent(e);

        if (controls.getVisibility() == View.VISIBLE) {
            h.removeCallbacks(hide);
            h.postDelayed(hide, HIDE_MS);
            if (bar.hasFocus() && !live) {
                if (lr) { if (down) seek((c == KeyEvent.KEYCODE_DPAD_LEFT ? -1 : 1) * speed(e)); return true; }
                if (ok) { if (down && e.getRepeatCount() == 0) togglePause(); return true; }
            }
            // ao vivo: cima/baixo continuam trocando de canal mesmo com a barra aberta
            if (live && (c == KeyEvent.KEYCODE_DPAD_UP || c == KeyEvent.KEYCODE_DPAD_DOWN)) { if (down) move(c == KeyEvent.KEYCODE_DPAD_UP ? 1 : -1); return true; }
            return super.dispatchKeyEvent(e);
        }
        if (live) {
            if (c == KeyEvent.KEYCODE_DPAD_UP || c == KeyEvent.KEYCODE_DPAD_DOWN) { if (down) move(c == KeyEvent.KEYCODE_DPAD_UP ? 1 : -1); return true; }
            if (lr) { if (down) showChannels(queue.length > 1); return true; }
        } else if (lr) { if (down) seek((c == KeyEvent.KEYCODE_DPAD_LEFT ? -1 : 1) * speed(e)); return true; }
        if (ok || c == KeyEvent.KEYCODE_MENU || c == KeyEvent.KEYCODE_DPAD_UP || c == KeyEvent.KEYCODE_DPAD_DOWN) {
            if (!down) showControls(true); // no soltar, para o mesmo toque não apertar um botão
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    /** segurar a tecla acelera. */
    private static long speed(KeyEvent e) { return e.getRepeatCount() > 20 ? 60000 : e.getRepeatCount() > 6 ? 30000 : STEP_MS; }

    private void digit(int d) {
        if (digits.length() >= 6) return;
        digits += d;
        number.setText(digits);
        number.setVisibility(View.VISIBLE);
        h.removeCallbacks(goNumber);
        h.postDelayed(goNumber, 1800);
    }

    private void jumpToNumber() {
        int n = Integer.parseInt(digits);
        digits = "";
        number.setVisibility(View.GONE);
        for (int i = 0; i < queue.length; i++) if (cat.items.get(queue[i]).num == n) { if (i != at) go(i); return; }
        int[] all = cat.ids("live", "all", app.user);
        if (n >= 1 && n <= all.length) {
            queue = all;
            ((BaseAdapter) channels.getAdapter()).notifyDataSetChanged();
            go(n - 1);
        } else Toast.makeText(this, "Canal " + n + " não existe na lista", Toast.LENGTH_SHORT).show();
    }

    @Override public void onBackPressed() {
        if (channels.getVisibility() == View.VISIBLE) showChannels(false);
        else if (controls.getVisibility() == View.VISIBLE && error.getVisibility() != View.VISIBLE) showControls(false);
        else super.onBackPressed();
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) MainActivity.immersive(this); }
}
