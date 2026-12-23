package br.com.ptv.player.core;

import java.util.Arrays;

final class IntList {
    int[] a = new int[8];
    int n;
    void add(int v) { if (n == a.length) a = Arrays.copyOf(a, n * 2); a[n++] = v; }
    int[] done() { return Arrays.copyOf(a, n); }
}
