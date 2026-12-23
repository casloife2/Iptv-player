/* Navegação por controle remoto. Uma "vista" tem zonas; cada zona cuida do foco dentro dela
   e, na borda, passa para a vizinha por zona.borda[direção]. */
(function () {
  'use strict';
  var A = window.APP;

  A.editando = function () {
    var e = document.activeElement;
    return e && e.tagName === 'INPUT' ? e : null;
  };
  A.focaDom = function (el) {
    var ed = A.editando();
    if (ed && ed !== el) ed.blur();
    if (el && el.tagName !== 'INPUT') { try { el.focus({ preventScroll: true }); } catch (e) { /* sem foco DOM, segue o visual */ } }
  };

  class Vista {
    constructor() { this.zona = null; }
    /* leva o foco para a zona; devolve false se ela não tem nada focável */
    vai(z, dica) {
      if (!z || !z.pode()) return false;
      if (this.zona && this.zona !== z) this.zona.sai();
      this.zona = z;
      z.entra(dica);
      return true;
    }
    tecla(k) {
      if (k === 'back') { this.volta(); return; }
      if (k === 'menu') { if (this.menu) this.menu(); return; }
      var z = this.zona;
      if (!z || !z.pode()) { if (this.resgata) this.resgata(); return; }
      if (z.tecla(k)) return;
      if (z.borda[k]) z.borda[k]();
    }
    volta() {}
    dorme() { if (this.zona) this.zona.sai(); }
    acorda() { if (this.zona && this.zona.pode()) this.zona.entra(); else if (this.resgata) this.resgata(); }
  }

  /* Zona de elementos fixos ([data-f]); anda pela geometria. */
  class Fixa {
    constructor(el) {
      var me = this;
      this.el = el; this.cur = null; this.borda = {}; this.aoFocar = null; this.vista = null;
      el.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== el && !(t.hasAttribute && t.hasAttribute('data-f'))) t = t.parentNode;
        if (t && t !== el && me.vista) { me.cur = t; me.vista.vai(me); }
      }, true);
    }
    lista() {
      return Array.prototype.filter.call(this.el.querySelectorAll('[data-f]'), function (e) {
        return !e.disabled && e.offsetWidth > 0;
      });
    }
    pode() { return this.lista().length > 0; }
    preferido(l) { return l[0]; }
    entra(alvo) {
      var l = this.lista();
      if (alvo && l.indexOf(alvo) >= 0) this.cur = alvo;
      if (l.indexOf(this.cur) < 0) this.cur = this.preferido(l);
      l.forEach(function (e) { e.classList.remove('on'); });
      var c = this.cur;
      c.classList.add('on');
      A.focaDom(c);
      this.mostra(c);
      if (this.aoFocar) this.aoFocar(c);
    }
    mostra(c) {
      var p = c.parentNode;
      while (p && p !== document.body) {
        var s = getComputedStyle(p), r = c.getBoundingClientRect(), q = p.getBoundingClientRect(), m = A.rem;
        if (s.overflowX === 'auto' && p.scrollWidth > p.clientWidth) {
          if (r.left < q.left + m) p.scrollLeft -= q.left + 2 * m - r.left;
          else if (r.right > q.right - m) p.scrollLeft += r.right - q.right + 2 * m;
        }
        if (s.overflowY === 'auto' && p.scrollHeight > p.clientHeight) {
          if (r.top < q.top + 1.5 * m) p.scrollTop -= q.top + 1.5 * m - r.top;
          else if (r.bottom > q.bottom - m) p.scrollTop += r.bottom - q.bottom + m;
        }
        p = p.parentNode;
      }
    }
    sai() { if (this.cur) this.cur.classList.remove('on'); }
    tecla(k) {
      var c = this.cur;
      if (k === 'ok') {
        if (c.tagName === 'INPUT') { c.focus(); A.api.keyboard(); } else c.click();
        return true;
      }
      if (k === 'hold') return true;
      var a = c.getBoundingClientRect(), best = null, bs = 1e9, v = k === 'up' || k === 'down';
      this.lista().forEach(function (e) {
        if (e === c) return;
        var b = e.getBoundingClientRect(), d, fora;
        if (k === 'up') d = a.top - b.bottom; else if (k === 'down') d = b.top - a.bottom;
        else if (k === 'left') d = a.left - b.right; else d = b.left - a.right;
        if (d < -4) return;
        fora = v ? Math.max(0, b.left - a.right, a.left - b.right) : Math.max(0, b.top - a.bottom, a.top - b.bottom);
        if (!v && fora > 0) return;
        /* desempate: começo mais alinhado */
        var s = Math.max(0, d) + fora * 3 + (v ? Math.abs(a.left - b.left) : Math.abs(a.top - b.top)) * 0.05;
        if (s < bs) { bs = s; best = e; }
      });
      if (!best) return false;
      this.entra(best);
      return true;
    }
  }

  /* Faixa horizontal de opções; focar já escolhe, com uma pequena espera. */
  class Faixa extends Fixa {
    constructor(el, aoEscolher) {
      super(el);
      var me = this;
      this.sel = null;
      this.escolhe = aoEscolher;
      this.logo = A.debounce(function () { me.marca(me.cur, true); }, 260);
      this.aoFocar = function (c) { if (c !== me.sel) me.logo(); else me.logo.cancel(); };
    }
    preferido(l) { return this.sel || l[0]; }
    entra(alvo) { if (!alvo && !this.el.contains(document.activeElement)) this.cur = this.sel; super.entra(alvo); }
    marca(b, avisa) {
      this.logo.cancel();
      if (!b || b === this.sel) return;
      if (this.sel) { this.sel.classList.remove('sel'); this.sel.removeAttribute('aria-current'); }
      this.sel = b;
      b.classList.add('sel');
      b.setAttribute('aria-current', 'true');
      if (avisa) this.escolhe(b.valor);
    }
    monta(ops, valor) {
      var me = this;
      this.logo.cancel();
      A.clear(this.el);
      this.sel = this.cur = null;
      ops.forEach(function (o) {
        var b = A.btn('chip', o.nome, function () { me.marca(b, true); });
        b.valor = o.valor;
        if (o.vivo) b.insertBefore(A.h('i', 'ponto'), b.firstChild);
        me.el.appendChild(b);
        if (o.valor === valor) me.marca(b, false);
      });
    }
    sai() { this.logo.cancel(); super.sai(); }
  }

  A.Vista = Vista;
  A.Fixa = Fixa;
  A.Faixa = Faixa;
}());
