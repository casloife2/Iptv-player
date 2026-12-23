package br.com.ptv.player.core;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Favoritos, vistos por último e ponto em que parou. Texto simples, uma linha por registro. */
public final class UserData {
    private static final int MAX_RECENT = 60, MAX_PROGRESS = 1000;
    private final HashSet<Long> favs = new HashSet<>();
    private final LinkedHashMap<Long, Boolean> recent = new LinkedHashMap<>();
    private final LinkedHashMap<Long, long[]> progress = new LinkedHashMap<>();

    public static UserData read(String text) {
        UserData u = new UserData();
        if (text == null) return u;
        for (String line : text.split("\n")) {
            String[] p = line.split(" ");
            try {
                if (p[0].equals("F")) u.favs.add(Long.parseLong(p[1]));
                else if (p[0].equals("R")) u.recent.put(Long.parseLong(p[1]), true);
                else if (p[0].equals("P")) u.progress.put(Long.parseLong(p[1]), new long[]{Long.parseLong(p[2]), Long.parseLong(p[3])});
            } catch (RuntimeException ignored) { /* linha estragada: pula */ }
        }
        return u;
    }

    public synchronized String write() {
        StringBuilder b = new StringBuilder();
        for (Long k : favs) b.append("F ").append(k).append('\n');
        for (Long k : recent.keySet()) b.append("R ").append(k).append('\n');
        for (Map.Entry<Long, long[]> e : progress.entrySet())
            b.append("P ").append(e.getKey()).append(' ').append(e.getValue()[0]).append(' ').append(e.getValue()[1]).append('\n');
        return b.toString();
    }

    public synchronized boolean toggleFav(long k) {
        if (favs.remove(k)) return false;
        favs.add(k);
        return true;
    }
    public synchronized boolean isFav(long k) { return favs.contains(k); }
    public synchronized boolean hasFavs() { return !favs.isEmpty(); }

    public synchronized void seen(long k) {
        recent.remove(k);
        recent.put(k, true);
        trim(recent, MAX_RECENT * 3);
    }

    /** posição de cada item visto: 0 = o mais recente. */
    public synchronized Map<Long, Integer> recentRank() {
        List<Long> l = new ArrayList<>(recent.keySet());
        Map<Long, Integer> m = new HashMap<>();
        for (int i = 0; i < l.size(); i++) m.put(l.get(i), l.size() - 1 - i);
        return m;
    }

    public synchronized void setProgress(long k, long pos, long dur) {
        progress.remove(k);
        progress.put(k, new long[]{pos, dur});
        trim(progress, MAX_PROGRESS);
    }
    /** ms salvos, ou 0 se nunca começou. */
    public synchronized long position(long k) { long[] p = progress.get(k); return p == null ? 0 : p[0]; }
    public synchronized double fraction(long k) {
        long[] p = progress.get(k);
        return p == null || p[1] <= 0 ? 0 : Math.max(0, Math.min(1, p[0] / (double) p[1]));
    }

    private static void trim(LinkedHashMap<Long, ?> m, int max) {
        while (m.size() > max) m.remove(m.keySet().iterator().next());
    }
}
