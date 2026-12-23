package br.com.ptv.player.core;

import java.text.Normalizer;
import java.util.Locale;

/** Texto: normalização para busca/comparação e escrita de JSON sem dependências. */
public final class Txt {
    private Txt() {}

    /** minúsculas, sem acento. */
    public static String norm(String s) {
        boolean ascii = true;
        for (int i = 0; i < s.length(); i++) if (s.charAt(i) > 127) { ascii = false; break; }
        if (!ascii) {
            String d = Normalizer.normalize(s, Normalizer.Form.NFD);
            StringBuilder b = new StringBuilder(d.length());
            for (int i = 0; i < d.length(); i++) {
                char c = d.charAt(i);
                if (Character.getType(c) != Character.NON_SPACING_MARK) b.append(c);
            }
            s = b.toString();
        }
        return s.toLowerCase(Locale.ROOT).trim();
    }

    /** só letras e números separados por um espaço; desfaz letras "estilizadas". Para comparar categorias. */
    public static String tag(String s) {
        s = norm(Normalizer.normalize(s, Normalizer.Form.NFKD));
        StringBuilder b = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (Character.isLetterOrDigit(c)) b.append(c);
            else if (b.length() > 0 && b.charAt(b.length() - 1) != ' ') b.append(' ');
        }
        return b.toString().trim();
    }

    public static long hash(String s, long h) {
        for (int i = 0; i < s.length(); i++) { h ^= s.charAt(i); h *= 0x100000001b3L; }
        return h;
    }

    public static StringBuilder str(StringBuilder b, String s) {
        b.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 32 || c == '\u2028' || c == '\u2029' || c == '<') {
                b.append("\\u");
                String x = Integer.toHexString(c);
                for (int k = x.length(); k < 4; k++) b.append('0');
                b.append(x);
            } else b.append(c);
        }
        return b.append('"');
    }

    public static String quote(String s) { return str(new StringBuilder(s.length() + 8), s).toString(); }
}
