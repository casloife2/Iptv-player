package br.com.ptv.player.core;

/** Uma entrada da lista. Endereços guardados em prefixo compartilhado + final, para caber em TV Box de 1 GB. */
public final class Item {
    public static final byte LIVE = 0, MOVIE = 1, EPISODE = 2;
    public String name;
    public byte type;
    public int group;
    public int season, ep;
    public int series = -1;
    public int num;
    public long key;
    public String userAgent;
    String urlPre, urlEnd, logoPre, logoEnd;

    public String url() { return urlPre + urlEnd; }
    public String logo() { return logoPre + logoEnd; }
}
