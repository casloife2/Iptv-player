package br.com.ptv.player.core;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Lê "16:00 - Time A x Time B | Canal" e separa os pedaços. */
public final class Game {
    public String home = "", away = "", time = "", info = "";

    private static final Pattern TIME = Pattern.compile("(?i)(?<![\\d:/])([01]?\\d|2[0-3])(?::([0-5]\\d)(?:\\s?h(?:s|rs|oras)?)?|\\s?h\\s?(?:([0-5]\\d)(?:\\s?min)?)?(?:s|rs)?)(?![\\dA-Za-z:])");
    /** "(RJ)", "(ESP)": parte do nome do time, não separador */
    private static final Pattern PLACE = Pattern.compile("\\((?!(?:FHD|UHD|HD|SD)\\))(\\p{Lu}{2,3})\\)");
    private static final Pattern AT = Pattern.compile("(?i)(?:^|\\s+)[àa]s$");
    private static final Pattern SCORE_END = Pattern.compile("^(.*\\D)\\s+\\d{1,2}$"), SCORE_START = Pattern.compile("^\\d{1,2}\\s+(\\D.*)$");
    private static final Pattern DATE = Pattern.compile("(?<![\\d/])\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?(?![\\d/])");
    private static final Pattern VS = Pattern.compile("\\s+(?:[xX×]|[vV][sS]?\\.?|[vV]ersus)\\s+");
    private static final Pattern CUT = Pattern.compile("\\s+[-–—•]+\\s+|\\s*[|\\[\\]()»]+\\s*|:\\s+");
    private static final Pattern QUALITY = Pattern.compile("(?i)(?:\\s+(?:FHD|UHD|HD|SD|4K|H\\.?265|HEVC|1080p?|720p?|ALT|OPC(?:AO|ÃO)?\\s*\\d*))+\\s*[²*]*$");
    private static final Pattern EDGE = Pattern.compile("^[\\s\\-–—•|:,;]+|[\\s\\-–—•|:,;]+$");

    public static Game parse(String name) {
        Game g = new Game();
        String s = PLACE.matcher(name.replace('\u00A0', ' ')).replaceAll("\uE000$1\uE001");
        Matcher t = TIME.matcher(s);
        if (t.find()) {
            String h = t.group(1), m = t.group(2) != null ? t.group(2) : t.group(3);
            g.time = (h.length() == 1 ? "0" + h : h) + ":" + (m == null ? "00" : m);
            s = s.substring(0, t.start()) + " | " + s.substring(t.end());
        }
        s = DATE.matcher(s).replaceAll(" | ");
        Matcher v = VS.matcher(s);
        if (v.find()) {
            String[] left = CUT.split(s.substring(0, v.start()));
            String[] right = CUT.split(s.substring(v.end()));
            int li = -1, ri = -1;
            for (int i = left.length - 1; i >= 0; i--) if (clean(left[i]).length() > 0) { li = i; break; }
            for (int i = 0; i < right.length; i++) if (clean(right[i]).length() > 0) { ri = i; break; }
            if (li >= 0 && ri >= 0) {
                g.home = clean(left[li]);
                g.away = clean(QUALITY.matcher(right[ri]).replaceAll(""));
                StringBuilder info = new StringBuilder();
                for (int i = 0; i < li; i++) add(info, left[i]);
                for (int i = ri + 1; i < right.length; i++) add(info, right[i]);
                g.info = info.toString();
                Matcher a = SCORE_END.matcher(g.home), b = SCORE_START.matcher(g.away);
                if (a.find() && b.find()) { g.home = a.group(1).trim(); g.away = b.group(1).trim(); }
                if (g.away.length() > 0) return g;
                g.home = g.away = g.info = "";
            }
        }
        return g;
    }

    private static void add(StringBuilder b, String s) {
        s = clean(s);
        if (s.length() == 0) return;
        if (b.length() > 0) b.append(" · ");
        b.append(s);
    }

    private static String clean(String s) { 
        s = EDGE.matcher(s).replaceAll("");
        s = EDGE.matcher(AT.matcher(s).replaceAll("")).replaceAll("");
        return s.replace('\uE000', '(').replace('\uE001', ')');
    }
}
