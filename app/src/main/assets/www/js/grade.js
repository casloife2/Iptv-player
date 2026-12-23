/* Grade virtual: só as linhas visíveis existem no DOM. Serve de lista (1 coluna) e de grade. */
(function () {
  'use strict';
  var A = window.APP, PAG = 60, MAXPAG = 14;

  /* Fonte paginada do nativo; guarda poucas páginas. */
  class Paginada {
    constructor(tipo, cat) { this.tipo = tipo; this.cat = cat; this.limpa(); }
    limpa() { this.pags = {}; this.ordem = []; this.total = 0; this.pag(0); }
    pag(p) {
      if (!this.pags[p]) {
        var r = A.api.items(this.tipo, this.cat, p * PAG, PAG);
        this.pags[p] = r.items || [];
        this.total = r.total || 0;
        this.ordem.push(p);
        if (this.ordem.length > MAXPAG) delete this.pags[this.ordem.shift()];
      }
      return this.pags[p];
    }
    get(i) { return this.pag(Math.floor(i / PAG))[i % PAG] || null; }
    /* onde foi parar o item depois de atualizar; -1 se sumiu de perto */
    acha(id, perto) {
      var ps = [Math.floor(perto / PAG), 0], a, i, j;
      for (a = 0; a < ps.length; a++) {
        if (ps[a] * PAG >= this.total) continue;
        var l = this.pag(ps[a]);
        for (i = 0, j = l.length; i < j; i++) if (l[i].id === id) return ps[a] * PAG + i;
      }
      return -1;
    }
  }
  class Vetor {
    constructor(v) { this.v = v; this.total = v.length; }
    get(i) { return this.v[i]; }
    acha(id) { for (var i = 0; i < this.v.length; i++) if (this.v[i].id === id) return i; return -1; }
  }

  /* o: {colunas(larguraEmRem), altura(larguraCelula, rem), vao (rem), cria() -> {el, usa(item,i)}, ok(item,i), segura(item,i), foca(item,i)} */
  class Grade {
    constructor(host, o) {
      var me = this;
      this.host = host; this.o = o; this.fonte = new Vetor([]);
      this.idx = 0; this.on = false; this.borda = {}; this.vista = null;
      this.vivas = {}; this.livres = []; this.cols = 1;
      host.classList.add('rola');
      this.esp = A.h('div', 'espaco');
      host.appendChild(this.esp);
      var pend = false;
      host.addEventListener('scroll', function () {
        if (pend) return;
        pend = true;
        requestAnimationFrame(function () { pend = false; me.pinta(); });
      }, { passive: true });
      this.toque();
    }
    usa(fonte, idx) {
      this.fonte = fonte;
      this.idx = Math.max(0, Math.min(idx || 0, fonte.total - 1));
      this.host.scrollTop = 0;
      this.arruma();
    }
    pode() { return this.fonte.total > 0; }
    item() { return this.pode() ? this.fonte.get(this.idx) : null; }
    /* recalcula medidas e mantém o item atual à vista */
    arruma() {
      var r = A.rem, o = this.o, w = this.host.clientWidth;
      if (!w) return;
      this.px = 0.5 * r; this.vao = o.vao * r;
      var util = w - 2 * this.px;
      this.cols = Math.max(1, o.colunas(util / r));
      this.cw = Math.floor((util - this.vao * (this.cols - 1)) / this.cols);
      this.ch = Math.round(o.altura(this.cw, r));
      this.passo = this.ch + this.vao;
      this.pb = (A.compacto ? 0.75 : 1.75) * r;
      var linhas = Math.ceil(this.fonte.total / this.cols);
      this.esp.style.height = (linhas ? this.px + linhas * this.passo - this.vao + this.pb : 0) + 'px';
      for (var i in this.vivas) this.solta(i);
      this.mostra(this.idx);
      this.pinta();
    }
    solta(i) {
      var c = this.vivas[i];
      delete this.vivas[i];
      c.el.style.display = 'none';
      c.el.classList.remove('on');
      this.livres.push(c);
    }
    mostra(i) {
      var y = this.px + Math.floor(i / this.cols) * this.passo, s = this.host.scrollTop, H = this.host.clientHeight;
      var topo = i < this.cols ? 0 : y - Math.min(this.passo * 0.35, 2.5 * A.rem);
      if (topo < s) this.host.scrollTop = topo;
      else if (y + this.ch + this.pb > s + H) this.host.scrollTop = Math.min(topo, y + this.ch + this.pb - H);
    }
    visivel(i) {
      var y = this.px + Math.floor(i / this.cols) * this.passo, s = this.host.scrollTop;
      return y + this.ch * 0.5 >= s && y + this.ch * 0.5 <= s + this.host.clientHeight;
    }
    pinta() {
      if (!this.passo) return;
      var s = this.host.scrollTop, H = this.host.clientHeight, n = this.fonte.total, i, c, it;
      var a = Math.max(0, Math.floor((s - this.px) / this.passo) - 1) * this.cols;
      var b = Math.min(n, (Math.ceil((s + H - this.px) / this.passo) + 1) * this.cols);
      for (i in this.vivas) if (+i < a || +i >= b) this.solta(i);
      for (i = a; i < b; i++) {
        if (this.vivas[i]) continue;
        it = this.fonte.get(i);
        if (!it) continue;
        c = this.livres.pop();
        if (!c) { c = this.o.cria(); c.el.classList.add('cel'); c.el.tabIndex = -1; this.esp.appendChild(c.el); }
        c.el.i = i;
        c.el.style.display = '';
        c.el.style.width = this.cw + 'px';
        c.el.style.height = this.ch + 'px';
        c.el.style.transform = 'translate(' + (this.px + (i % this.cols) * (this.cw + this.vao)) + 'px,' + (this.px + Math.floor(i / this.cols) * this.passo) + 'px)';
        c.usa(it, i);
        c.el.classList.toggle('on', this.on && i === this.idx);
        this.vivas[i] = c;
      }
      A.agendaImagens();
    }
    repinta() { for (var i in this.vivas) { var it = this.fonte.get(+i); if (it) this.vivas[i].usa(it, +i); } }
    entra(i) {
      if (typeof i === 'number') this.idx = Math.max(0, Math.min(i, this.fonte.total - 1));
      this.on = true;
      this.mostra(this.idx);
      this.pinta();
      for (var k in this.vivas) this.vivas[k].el.classList.toggle('on', +k === this.idx);
      if (this.vivas[this.idx]) A.focaDom(this.vivas[this.idx].el);
      if (this.o.foca) this.o.foca(this.item(), this.idx);
    }
    sai() {
      this.on = false;
      if (this.vivas[this.idx]) this.vivas[this.idx].el.classList.remove('on');
    }
    tecla(k) {
      var i = this.idx, n = this.fonte.total, c = this.cols;
      if (k === 'ok') { this.o.ok(this.item(), i); return true; }
      if (k === 'hold') { if (this.o.segura) this.o.segura(this.item(), i); return true; }
      /* rolou com o dedo e voltou ao controle: retoma do que está na tela */
      if (!this.visivel(i)) {
        this.entra(Math.max(0, Math.ceil((this.host.scrollTop - this.px) / this.passo)) * c);
        return true;
      }
      if (k === 'left') { if (i % c === 0) return false; i--; }
      else if (k === 'right') { if (i % c === c - 1 || i === n - 1) return false; i++; }
      else if (k === 'up') { if (i < c) return false; i -= c; }
      else if (k === 'down') {
        if (i + c < n) i += c;
        else if (Math.floor(i / c) < Math.floor((n - 1) / c)) i = n - 1;
        else return false;
      } else return false;
      this.entra(i);
      return true;
    }
    toque() {
      var me = this, t = 0, x = 0, y = 0, longo = false;
      function cel(ev) {
        var e = ev.target;
        while (e && e !== me.host && !(e.classList && e.classList.contains('cel'))) e = e.parentNode;
        return e && e !== me.host ? e : null;
      }
      function fim() { clearTimeout(t); }
      this.host.addEventListener('pointerdown', function (ev) {
        var c = cel(ev);
        longo = false; fim();
        if (!c || ev.button > 0) return;
        x = ev.clientX; y = ev.clientY;
        t = setTimeout(function () {
          longo = true;
          me.vista.vai(me, c.i);
          if (me.o.segura) me.o.segura(me.item(), c.i);
        }, 550);
      });
      this.host.addEventListener('pointermove', function (ev) { if (Math.abs(ev.clientX - x) + Math.abs(ev.clientY - y) > 12) fim(); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { me.host.addEventListener(n, fim); });
      this.host.addEventListener('scroll', fim, { passive: true });
      this.host.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
      this.host.addEventListener('click', function (ev) {
        var c = cel(ev);
        if (!c || longo) { longo = false; return; }
        me.vista.vai(me, c.i);
        me.o.ok(me.item(), c.i);
      });
    }
  }

  A.Paginada = Paginada;
  A.Vetor = Vetor;
  A.Grade = Grade;
}());
