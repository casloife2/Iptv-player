package br.com.ptv.player.core;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CharsetDecoder;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** A lista M3U lida e organizada. Depois de pronta não muda, então pode ser usada por várias threads. */
public final class Catalog {
    public interface Progress { void count(int n); }

    private static final String SEP = "[\\s._\\-–|\\[(:,]*";
    /** pares temporada/episódio; o último grupo é só o episódio */
    private static final Pattern EPISODE = Pattern.compile("(?i)" + SEP + "\\bS\\s?(\\d{1,3})[\\s._\\-]*E(?:P)?\\s?(\\d{1,4})\\b[\\])]*|"
            + SEP + "\\bT\\s?(\\d{1,3})[\\s._\\-|]*EP?\\.?\\s?(\\d{1,4})\\b[\\])]*|\\s+(\\d{1,2})x(\\d{2,3})\\b|"
            + SEP + "\\b(?:temporada|season|temp\\.?)\\s*(\\d{1,3})[\\s._\\-–|,:]*(?:epis[oó]dio|episode|ep\\.?|cap[ií]tulo)\\s*(\\d{1,4})\\b|"
            + SEP + "\\b(?:epis[oó]dio|episode|ep\\.?|cap[ií]tulo|cap\\.)\\s*(\\d{1,4})\\b");
    /** sobre Txt.tag(categoria) */
    private static final String LEAGUE = "futebol|esportes?|nba|nfl|ufc|brasileirao|libertadores|champions|premiere|copa";
    private static final String WHEN = "do dia|de hoje|hoje|ao vivo|agora|live|da rodada|amanha";
    private static final Pattern GAMES = Pattern.compile("\\b(jogos?|partidas?)\\b|\\b(" + LEAGUE + "|eventos?)\\b.*\\b(" + WHEN + ")\\b"
            + "|\\b(" + WHEN + ")\\b.*\\b(" + LEAGUE + ")\\b|\\beventos? esportivos?\\b");
    private static final Pattern NOT_GAMES = Pattern.compile("\\b(shows?|musicas?|musicais|clipes?|mortais|vorazes|video ?games?|games?|gamers?|filmes?|series?)\\b");
    private static final Pattern SPORT = Pattern.compile("\\besport|\\bsport|\\b(futebol|premiere|espn|nba|nfl|ufc|combate|brasileirao|libertadores|champions|copa)\\b");

    public final List<Item> items = new ArrayList<>();
    public final List<Series> series = new ArrayList<>();
    public final List<String> groups = new ArrayList<>();
    public boolean sportsFallback;

    /** por tipo: id do grupo -> itens (séries: ids de Series) */
    private final Map<String, LinkedHashMap<Integer, int[]>> cats = new HashMap<>();
    private final Map<String, int[]> all = new HashMap<>();

    // ---------- leitura ----------

    public static Catalog parse(InputStream in, Progress progress) throws IOException {
        Catalog c = new Catalog();
        BufferedReader r = new BufferedReader(new InputStreamReader(in, "ISO-8859-1"), 1 << 16);
        HashMap<String, String> pool = new HashMap<>();
        HashMap<String, Integer> groupIds = new HashMap<>();
        HashMap<String, Integer> seriesIds = new HashMap<>();
        List<IntList> seriesEps = new ArrayList<>();
        String line, info = null, extGroup = null, ua = null;
        CharsetDecoder utf8 = Charset.forName("UTF-8").newDecoder();
        while ((line = r.readLine()) != null) {
            line = decode(line, utf8).trim();
            if (line.length() == 0) continue;
            if (line.charAt(0) == '\uFEFF') line = line.substring(1);
            if (line.startsWith("#")) {
                if (line.regionMatches(true, 0, "#EXTINF", 0, 7)) { info = line; ua = null; }
                else if (line.regionMatches(true, 0, "#EXTGRP:", 0, 8)) extGroup = line.substring(8).trim();
                else if (line.regionMatches(true, 0, "#EXTVLCOPT:http-user-agent=", 0, 27)) ua = line.substring(27).trim();
                continue;
            }
            if (info == null) continue;
            if (line.indexOf("://") > 0) c.add(info, extGroup, ua, line, pool, groupIds, seriesIds, seriesEps);
            info = null;
            extGroup = null;
            if (progress != null && c.items.size() % 500 == 0) progress.count(c.items.size());
        }
        c.organize(seriesEps);
        return c;
    }

    /** a lista é lida byte a byte; aqui cada linha vira UTF-8, ou fica em Latin-1 se não for UTF-8 válido. */
    private static String decode(String raw, CharsetDecoder utf8) {
        for (int i = 0; i < raw.length(); i++) if (raw.charAt(i) > 127) {
            byte[] b = new byte[raw.length()];
            for (int k = 0; k < b.length; k++) b[k] = (byte) raw.charAt(k);
            try { return utf8.decode(ByteBuffer.wrap(b)).toString(); } catch (CharacterCodingException e) { return raw; }
        }
        return raw;
    }

    private void add(String info, String extGroup, String ua, String url, HashMap<String, String> pool,
                     HashMap<String, Integer> groupIds, HashMap<String, Integer> seriesIds, List<IntList> seriesEps) {
        int pipe = url.indexOf('|');
        if (pipe > 0) {
            String opts = url.substring(pipe + 1);
            url = url.substring(0, pipe).trim();
            for (String o : opts.split("&"))
                if (o.regionMatches(true, 0, "user-agent=", 0, 11)) ua = o.substring(11);
        }
        // nome: depois da primeira vírgula fora de aspas; se as aspas estiverem quebradas, a última vírgula
        int cut = -1;
        boolean q = false;
        for (int i = 0; i < info.length(); i++) {
            char ch = info.charAt(i);
            if (ch == '"') q = !q;
            else if (ch == ',' && !q) { cut = i; break; }
        }
        if (cut < 0) cut = info.lastIndexOf(',');
        String head = cut < 0 ? info : info.substring(0, cut);
        String name = cut < 0 ? "" : info.substring(cut + 1).trim();
        if (name.length() == 0) name = attr(head, "tvg-name");
        if (name.length() == 0) name = "Sem nome";
        String group = attr(head, "group-title");
        if (group.length() == 0 && extGroup != null) group = extGroup;
        if (group.length() == 0) group = "Sem categoria";
        Integer gid = groupIds.get(group);
        if (gid == null) { gid = groups.size(); groups.add(group); groupIds.put(group, gid); }

        Item it = new Item();
        it.name = name;
        it.group = gid;
        it.userAgent = ua == null || ua.length() == 0 ? null : intern(pool, ua);
        int s = url.lastIndexOf('/') + 1;
        it.urlPre = intern(pool, url.substring(0, s));
        it.urlEnd = url.substring(s);
        String logo = attr(head, "tvg-logo");
        if (!logo.startsWith("http://") && !logo.startsWith("https://")) logo = "";
        s = logo.lastIndexOf('/') + 1;
        it.logoPre = intern(pool, logo.substring(0, s));
        it.logoEnd = logo.substring(s);

        String low = url.toLowerCase(Locale.ROOT);
        int end = low.indexOf('?');
        String path = end < 0 ? low : low.substring(0, end);
        boolean file = path.endsWith(".mp4") || path.endsWith(".mkv") || path.endsWith(".avi") || path.endsWith(".mov")
                || path.endsWith(".wmv") || path.endsWith(".rmvb") || path.endsWith(".divx") || path.endsWith(".mpeg") || path.endsWith(".m4v") || path.endsWith(".mpg") || path.endsWith(".webm");
        boolean isSeries = path.contains("/series/");
        boolean isMovie = path.contains("/movie/");
        it.type = Item.LIVE;
        if (isSeries || isMovie || file) {
            Matcher m = EPISODE.matcher(name);
            boolean ep = !isMovie && m.find();
            if (ep || isSeries) {
                it.type = Item.EPISODE;
                String title = name;
                if (ep) {
                    int g = 1;
                    while (g < 9 && m.group(g) == null) g += 2;
                    it.season = g == 9 ? 1 : Integer.parseInt(m.group(g));
                    it.ep = Integer.parseInt(m.group(g == 9 ? 9 : g + 1));
                    title = name.substring(0, m.start()).trim();
                    if (title.length() == 0) title = group;
                } else { it.season = 1; }
                String k = gid + "|" + Txt.norm(title);
                Integer sid = seriesIds.get(k);
                if (sid == null) {
                    sid = series.size();
                    Series se = new Series();
                    se.name = title;
                    se.logo = logo;
                    se.group = gid;
                    se.key = Txt.hash("s|" + Txt.norm(title) + "|" + Txt.norm(group), 0xcbf29ce484222325L);
                    series.add(se);
                    seriesIds.put(k, sid);
                    seriesEps.add(new IntList());
                } else if (series.get(sid).logo.length() == 0) series.get(sid).logo = logo;
                it.series = sid;
                seriesEps.get(sid).add(items.size());
                if (!ep) it.ep = seriesEps.get(sid).n;
            } else it.type = Item.MOVIE;
        }
        it.key = Txt.hash(it.type + "|" + name + "|" + group, 0xcbf29ce484222325L);
        items.add(it);
    }

    private static String intern(HashMap<String, String> pool, String s) {
        String o = pool.get(s);
        if (o != null) return o;
        if (pool.size() < 50000) pool.put(s, s);
        return s;
    }

    static String attr(String head, String name) {
        int i = 0, n = name.length();
        while ((i = indexOfIgnoreCase(head, name, i)) >= 0) {
            int e = i + n;
            if (e + 1 < head.length() && head.charAt(e) == '=' && (i == 0 || head.charAt(i - 1) <= ' ' || head.charAt(i - 1) == '"')) {
                if (head.charAt(e + 1) == '"') {
                    int z = head.indexOf('"', e + 2);
                    return (z < 0 ? head.substring(e + 2) : head.substring(e + 2, z)).trim();
                }
                int z = head.indexOf(' ', e + 1);
                return (z < 0 ? head.substring(e + 1) : head.substring(e + 1, z)).trim();
            }
            i = e;
        }
        return "";
    }

    private static int indexOfIgnoreCase(String s, String t, int from) {
        for (int i = from; i <= s.length() - t.length(); i++) if (s.regionMatches(true, i, t, 0, t.length())) return i;
        return -1;
    }

    private void organize(List<IntList> seriesEps) {
        Map<Integer, IntList> live = new LinkedHashMap<>(), movie = new LinkedHashMap<>(), ser = new LinkedHashMap<>();
        IntList liveAll = new IntList(), movieAll = new IntList(), serAll = new IntList();
        for (int i = 0; i < items.size(); i++) {
            Item it = items.get(i);
            if (it.type == Item.LIVE) { put(live, it.group, i); liveAll.add(i); it.num = liveAll.n; }
            else if (it.type == Item.MOVIE) { put(movie, it.group, i); movieAll.add(i); }
        }
        for (int i = 0; i < series.size(); i++) {
            Series s = series.get(i);
            int[] raw = seriesEps.get(i).done();
            Integer[] box = new Integer[raw.length];
            for (int k = 0; k < raw.length; k++) box[k] = raw[k];
            Arrays.sort(box, (a, b) -> {
                Item x = items.get(a), y = items.get(b);
                return x.season != y.season ? Integer.compare(x.season, y.season) : Integer.compare(x.ep, y.ep);
            });
            for (int k = 0; k < raw.length; k++) raw[k] = box[k];
            s.episodes = raw;
            put(ser, s.group, i);
            serAll.add(i);
        }
        Map<Integer, IntList> sports = pickSports(live, GAMES);
        if (sports.isEmpty()) {
            sports = pickSports(live, SPORT);
            sportsFallback = !sports.isEmpty();
        }
        IntList spAll = new IntList();
        for (IntList l : sports.values()) for (int k = 0; k < l.n; k++) spAll.add(l.a[k]);
        store("live", live, liveAll); store("movie", movie, movieAll); store("series", ser, serAll); store("sports", sports, spAll);
    }

    private Map<Integer, IntList> pickSports(Map<Integer, IntList> live, Pattern p) {
        Map<Integer, IntList> out = new LinkedHashMap<>();
        for (Map.Entry<Integer, IntList> e : live.entrySet())
        {
            String t = Txt.tag(groups.get(e.getKey()));
            if (p.matcher(t).find() && !NOT_GAMES.matcher(t).find()) out.put(e.getKey(), e.getValue());
        }
        return out;
    }

    private static void put(Map<Integer, IntList> m, int g, int id) {
        IntList l = m.get(g);
        if (l == null) m.put(g, l = new IntList());
        l.add(id);
    }

    private void store(String type, Map<Integer, IntList> m, IntList a) {
        LinkedHashMap<Integer, int[]> o = new LinkedHashMap<>();
        for (Map.Entry<Integer, IntList> e : m.entrySet()) o.put(e.getKey(), e.getValue().done());
        cats.put(type, o);
        all.put(type, a.done());
    }

    // ---------- consultas ----------

    public int count(String type) { int[] a = all.get(type); return a == null ? 0 : a.length; }

    private long keyOf(String type, int id) { return type.equals("series") ? series.get(id).key : items.get(id).key; }

    public int[] ids(String type, String cat, UserData u) {
        int[] a = all.get(type);
        if (a == null) return new int[0];
        if (cat.equals("all")) return a;
        if (cat.equals("fav")) {
            IntList l = new IntList();
            if (!u.hasFavs()) return new int[0];
            HashSet<Long> had = new HashSet<>();
            for (int id : a) { long k = keyOf(type, id); if (u.isFav(k) && had.add(k)) l.add(id); }
            return l.done();
        }
        if (cat.equals("recent")) {
            Map<Long, Integer> rank = u.recentRank();
            if (rank.isEmpty()) return new int[0];
            Integer[] slot = new Integer[rank.size()];
            for (int id : a) {
                long k = keyOf(type, id);
                Integer r = rank.get(k);
                if (r == null || slot[r] != null) continue;
                if (type.equals("movie")) { double f = u.fraction(k); if (f <= 0 || f >= 0.95) continue; }
                slot[r] = id;
            }
            IntList l = new IntList();
            for (Integer id : slot) if (id != null && l.n < 60) l.add(id);
            return l.done();
        }
        if (cat.startsWith("g")) {
            for (Map.Entry<Integer, int[]> e : cats.get(type).entrySet()) if (groupId(e.getKey()).equals(cat)) return e.getValue();
        }
        return new int[0];
    }

    /** pelo nome, para continuar valendo quando a lista é atualizada. */
    private String groupId(int g) { return "g" + Long.toHexString(Txt.hash(groups.get(g), 0xcbf29ce484222325L)); }

    public String categoriesJson(String type, UserData u) {
        StringBuilder b = new StringBuilder("[");
        if (all.containsKey(type) && count(type) > 0) {
            cat(b, "fav", "Favoritos", ids(type, "fav", u).length);
            cat(b, "recent", type.equals("live") || type.equals("sports") ? "Vistos por último" : "Continuar assistindo", ids(type, "recent", u).length);
            cat(b, "all", "Tudo", count(type));
            for (Map.Entry<Integer, int[]> e : cats.get(type).entrySet())
                cat(b, groupId(e.getKey()), groups.get(e.getKey()), e.getValue().length);
        }
        return b.append(']').toString();
    }

    private static void cat(StringBuilder b, String id, String name, int n) {
        if (n == 0) return;
        if (b.length() > 1) b.append(',');
        b.append("{\"id\":\"").append(id).append("\",\"name\":");
        Txt.str(b, name).append(",\"count\":").append(n).append('}');
    }

    public String itemsJson(String type, String cat, int offset, int limit, UserData u) {
        int[] l = ids(type, cat, u);
        StringBuilder b = new StringBuilder("{\"total\":").append(l.length).append(",\"items\":[");
        int from = Math.max(0, offset), to = (int) Math.min(l.length, (long) from + Math.max(0, Math.min(limit, 500)));
        for (int i = from; i < to; i++) { if (i > from) b.append(','); itemJson(b, type, l[i], u); }
        return b.append("]}").toString();
    }

    private void itemJson(StringBuilder b, String type, int id, UserData u) {
        b.append("{\"id\":").append(id).append(",\"type\":\"").append(type).append("\",\"name\":");
        if (type.equals("series")) {
            Series s = series.get(id);
            Txt.str(b, s.name).append(",\"logo\":");
            Txt.str(b, s.logo).append(",\"fav\":").append(u.isFav(s.key)).append(",\"progress\":0,\"episodes\":").append(s.episodes.length).append('}');
            return;
        }
        Item it = items.get(id);
        Txt.str(b, it.name).append(",\"logo\":");
        Txt.str(b, it.logo()).append(",\"fav\":").append(u.isFav(it.key)).append(",\"progress\":").append(frac(u.fraction(it.key)));
        if (it.type == Item.LIVE) b.append(",\"num\":").append(it.num);
        if (type.equals("sports")) {
            Game g = Game.parse(it.name);
            Txt.str(b.append(",\"home\":"), g.home);
            Txt.str(b.append(",\"away\":"), g.away);
            Txt.str(b.append(",\"time\":"), g.time);
            Txt.str(b.append(",\"info\":"), g.info);
        }
        b.append('}');
    }

    private static String frac(double d) { return d <= 0 ? "0" : String.valueOf(Math.round(d * 1000) / 1000.0); }

    public String seriesJson(int id, UserData u) {
        if (id < 0 || id >= series.size()) return "null";
        Series s = series.get(id);
        StringBuilder b = new StringBuilder("{\"id\":").append(id).append(",\"name\":");
        Txt.str(b, s.name).append(",\"logo\":");
        Txt.str(b, s.logo).append(",\"fav\":").append(u.isFav(s.key)).append(",\"seasons\":[");
        int season = Integer.MIN_VALUE;
        for (int e : s.episodes) {
            Item it = items.get(e);
            if (it.season != season) {
                b.append(season == Integer.MIN_VALUE ? "" : "]},").append("{\"season\":").append(it.season).append(",\"episodes\":[");
                season = it.season;
            } else b.append(',');
            b.append("{\"id\":").append(e).append(",\"name\":");
            Txt.str(b, it.name).append(",\"ep\":").append(it.ep).append(",\"progress\":").append(frac(u.fraction(it.key))).append('}');
        }
        if (s.episodes.length > 0) b.append("]}");
        return b.append("]}").toString();
    }

    public String searchJson(String text, int limit, UserData u) {
        String[] words = Txt.norm(text).split("\\s+");
        StringBuilder b = new StringBuilder("[");
        if (words.length == 0 || words[0].length() == 0) return "[]";
        // divide o limite para um tipo não esconder os outros
        String[] types = {"live", "movie", "series"};
        List<IntList> found = new ArrayList<>();
        for (String t : types) {
            IntList l = new IntList();
            HashSet<String> had = new HashSet<>();
            for (int id : all.get(t)) {
                String n = Txt.norm(t.equals("series") ? series.get(id).name : items.get(id).name);
                boolean ok = true;
                for (String w : words) if (!n.contains(w)) { ok = false; break; }
                if (ok && (t.equals("live") || had.add(n))) l.add(id);
                if (l.n >= limit) break;
            }
            found.add(l);
        }
        int[] take = new int[3];
        int left = limit;
        for (boolean more = true; more && left > 0; ) {
            more = false;
            for (int t = 0; t < 3 && left > 0; t++) if (take[t] < found.get(t).n) { take[t]++; left--; more = true; }
        }
        for (int t = 0; t < 3; t++) for (int k = 0; k < take[t]; k++) {
            if (b.length() > 1) b.append(',');
            itemJson(b, types[t], found.get(t).a[k], u);
        }
        return b.append(']').toString();
    }

    /** ids que o player percorre com próximo/anterior. */
    public int[] queue(String type, int id, String cat, UserData u) {
        if (type.equals("episode")) return series.get(items.get(id).series).episodes;
        if (type.equals("movie")) return new int[]{id};
        int[] l = ids(type, cat == null || cat.length() == 0 ? "all" : cat, u);
        for (int x : l) if (x == id) return l;
        return ids("live", "all", u);
    }

    public boolean toggleFav(String type, int id, UserData u) {
        int n = type.equals("series") ? series.size() : items.size();
        return id >= 0 && id < n && u.toggleFav(keyOf(type, id));
    }
}
