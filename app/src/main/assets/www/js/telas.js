/* Telas do app. A Casca tem o menu fixo e mostra uma tela por vez;
   diálogos, página da série e progresso são camadas (vistas empilhadas em app.js). */
(function () {
  'use strict';
  var A = window.APP, h = A.h, add = A.add, api = A.api;

  function unidade(tipo, n) {
    var u = { live: ['canal', 'canais'], movie: ['filme', 'filmes'], series: ['série', 'séries'], sports: ['item', 'itens'] }[tipo];
    return A.plural(n, u[0], u[1]);
  }
  function pct(e, p) { e.parentNode.hidden = !(p > 0); e.style.transform = 'scaleX(' + Math.max(0.03, Math.min(1, p || 0)) + ')'; }
  function barra(cls) { var b = h('span', 'barra' + (cls ? ' ' + cls : '')); b.appendChild(h('i')); return b; }

  /* ---- Células ---- */
  function celCategoria(sel) {
    return function () {
      var el = h('button', 'cat'), n = h('span', 'cat-nome'), q = h('span', 'cat-qtd');
      add(el, n, q);
      return { el: el, usa: function (c) {
        n.textContent = c.name; q.textContent = A.num(c.count);
        el.classList.toggle('sel', c.id === sel());
      } };
    };
  }
  function celCanal() {
    var el = h('button', 'linha canal'), num = h('span', 'canal-num'), cx = h('span', 'logo-cx'), ini = h('b'), nome = h('span', 'linha-nome');
    var im = new A.Imagem(cx);
    cx.appendChild(ini);
    add(el, num, cx, nome, A.icon('estrela'));
    return { el: el, usa: function (it) {
      num.textContent = it.num || '';
      nome.textContent = it.name;
      ini.textContent = inicial(it.name);
      el.classList.toggle('fav', !!it.fav);
      im.usa(it.logo);
    } };
  }
  function inicial(n) { var m = /[A-Za-zÀ-ÿ0-9]/.exec(n || ''); return m ? m[0].toUpperCase() : ''; }
  function celPoster() {
    var el = h('button', 'poster'), cx = h('span', 'capa'), t = h('span', 'capa-titulo'), nome = h('span', 'poster-nome'), b = barra();
    var im = new A.Imagem(cx);
    add(cx, t, b, A.icon('estrela'));
    add(el, cx, nome);
    return { el: el, usa: function (it) {
      t.textContent = nome.textContent = it.name;
      el.classList.toggle('fav', !!it.fav);
      pct(b.firstChild, it.progress);
      im.usa(it.logo);
    } };
  }
  /* Cartão de confronto: meio-campo visto de cima, com o horário no círculo central. */
  function celJogo() {
    var el = h('button', 'jogo'), campo = h('span', 'campo'), casa = h('span', 'time casa'), circ = h('span', 'circulo'), fora = h('span', 'time fora');
    var solto = h('span', 'jogo-solto'), pe = h('span', 'jogo-pe'), cx = h('span', 'logo-cx'), info = h('span', 'jogo-info');
    var im = new A.Imagem(cx);
    add(campo, casa, circ, fora);
    add(pe, cx, info, A.icon('estrela'));
    add(el, campo, solto, pe);
    return { el: el, usa: function (it) {
      var duelo = !!(it.home && it.away);
      el.classList.toggle('duelo', duelo);
      el.classList.toggle('fav', !!it.fav);
      casa.textContent = it.home || ''; fora.textContent = it.away || '';
      circ.textContent = it.time || 'x';
      circ.classList.toggle('sem-hora', !it.time);
      solto.textContent = duelo ? '' : it.name;
      info.textContent = duelo ? (it.info || '') : [it.time, it.info].filter(Boolean).join('  ');
      el.setAttribute('aria-label', duelo ? it.home + ' x ' + it.away + (it.time ? ', ' + it.time : '') + (it.info ? ', ' + it.info : '') : it.name);
      im.usa(it.logo);
      pe.classList.toggle('sem-logo', !it.logo);
      el.classList.toggle('sem-info', !info.textContent);
    } };
  }
  function celBusca() {
    var el = h('button', 'linha achado'), cx = h('span', 'logo-cx'), ini = h('b'), nome = h('span', 'linha-nome'), tipo = h('span', 'linha-tipo');
    var im = new A.Imagem(cx);
    cx.appendChild(ini);
    add(el, cx, nome, tipo, A.icon('estrela'));
    return { el: el, usa: function (it) {
      nome.textContent = it.name; ini.textContent = inicial(it.name);
      tipo.textContent = { live: 'Canal', movie: 'Filme', series: 'Série', sports: 'Esporte' }[it.type] || '';
      el.classList.toggle('fav', !!it.fav);
      im.usa(it.logo);
    } };
  }
  function umaColuna() { return 1; }

  function abre(it, tipo, cat) {
    if (!it) return;
    var t = it.type || tipo;
    if (t === 'series') A.empilha(new Serie(it));
    else api.play(t, it.id, cat);
  }
  function favorita(it, tipo) {
    if (!it) return false;
    it.fav = api.fav(it.type || tipo, it.id);
    A.avisa(it.fav ? 'Adicionado aos favoritos' : 'Removido dos favoritos');
    return true;
  }
  function vazio(titulo, texto, botao) {
    return add(h('div', 'vazio'), h('h2', '', titulo), h('p', '', texto), botao);
  }

  /* ======== Casca com menu ======== */
  var ABAS = [
    { id: 'live', nome: 'Canais' }, { id: 'movie', nome: 'Filmes' }, { id: 'series', nome: 'Séries' }, { id: 'sports', nome: 'Esportes' },
    { id: 'busca', nome: 'Buscar', icone: 'busca' }, { id: 'ajustes', nome: 'Configurações', icone: 'ajustes' }
  ];
  class Casca extends A.Vista {
    constructor() {
      super();
      var me = this;
      this.el = h('div', 'casca');
      var topo = h('header', 'topo'), logo = h('img', 'marca'), nav = h('nav', 'abas');
      logo.src = 'img/logo.svg'; logo.alt = 'PTV Player';
      nav.setAttribute('aria-label', 'Menu principal');
      this.corpo = h('main', 'corpo');
      add(topo, logo, nav);
      add(this.el, topo, this.corpo);
      this.abas = {};
      ABAS.forEach(function (a) {
        var b = A.btn('aba' + (a.icone ? ' aba-ico' : ''), a.icone ? null : a.nome, function () { me.mostra(a.id); me.entraTela(); });
        if (a.icone) { b.appendChild(A.icon(a.icone)); b.setAttribute('aria-label', a.nome); b.title = a.nome; }
        b.aba = a.id;
        me.abas[a.id] = b;
        nav.appendChild(b);
      });
      this.menuZ = new A.Fixa(nav);
      this.menuZ.vista = this;
      this.menuZ.preferido = function () { return me.abas[me.atual]; };
      this.menuZ.borda.down = function () { me.mostra(me.menuZ.cur.aba); me.entraTela(); };
      this.troca = A.debounce(function () { if (me.zona === me.menuZ) me.mostra(me.menuZ.cur.aba); }, 300);
      this.menuZ.aoFocar = function (b) { if (b.aba !== me.atual) me.troca(); else me.troca.cancel(); };
      this.telas = {
        live: new Catalogo(this, 'live'), movie: new Catalogo(this, 'movie'), series: new Catalogo(this, 'series'),
        sports: new Esportes(this), busca: new Busca(this), ajustes: new Ajustes(this)
      };
    }
    mostra(id) {
      this.troca.cancel();
      if (id === this.atual) return;
      if (this.atual) {
        this.telas[this.atual].desmonta();
        this.abas[this.atual].classList.remove('sel');
        this.abas[this.atual].removeAttribute('aria-current');
      }
      this.atual = id;
      this.abas[id].classList.add('sel');
      this.abas[id].setAttribute('aria-current', 'page');
      A.clear(this.corpo);
      this.tela = this.telas[id];
      if (this.zona && this.zona !== this.menuZ) this.zona = null;
      this.tela.monta(this.corpo);
    }
    entraTela() { if (!this.tela.entra()) this.menu(); }
    menu() { this.vai(this.menuZ, this.abas[this.atual]); }
    resgata() { this.entraTela(); }
    volta() {
      if (this.zona === this.menuZ) { A.confirmaSaida(); return; }
      if (!this.tela.volta()) this.menu();
    }
    /* zona da tela sobe para o menu na borda de cima */
    liga(z, borda) {
      var me = this;
      z.vista = this;
      z.borda = borda || {};
      if (!z.borda.up) z.borda.up = function () { me.menu(); };
      return z;
    }
    atualiza() {
      var noMenu = this.zona === this.menuZ;
      this.tela.atualiza();
      if (!noMenu && !(this.zona && this.zona.pode())) this.entraTela();
    }
    redimensiona() { this.tela.arruma(); }
  }

  /* ---- Base das telas com categorias ---- */
  class ComCategorias {
    constructor(casca, tipo) { this.casca = casca; this.tipo = tipo; this.cat = null; this.idx = {}; this.naLista = false; }
    carregaCats() {
      this.cats = api.cats(this.tipo);
      if (this.posCat() < 0) {
        var t = this.cats.filter(function (c) { return c.id === 'all'; })[0] || this.cats[0];
        this.cat = t ? t.id : null;
      }
    }
    posCat() { for (var i = 0; i < this.cats.length; i++) if (this.cats[i].id === this.cat) return i; return -1; }
    catAtual() { return this.cats[this.posCat()] || { name: '', count: 0 }; }
    guarda() { if (this.lista && this.cat !== null) this.idx[this.cat] = this.lista.idx; }
    enche() {
      this.lista.usa(new A.Paginada(this.tipo, this.cat), this.idx[this.cat] || 0);
      this.cabeca();
    }
    escolhe(id) {
      if (id === this.cat) return;
      this.guarda();
      this.cat = id;
      this.enche();
    }
    /* depois de favoritar ou voltar do player: o foco segue o mesmo item, quando ele continua por perto */
    atualiza() {
      if (!this.lista) { var c = this.casca.corpo; this.desmonta(); A.clear(c); this.monta(c); return; }
      var it = this.lista.item(), i = this.lista.idx, antes = this.cat, on = this.lista.on;
      A.esqueceFalhas();
      this.carregaCats();
      this.pintaCats();
      if (!this.cats.length) { c = this.casca.corpo; this.desmonta(); A.clear(c); this.monta(c); return; }
      if (antes !== this.cat) { this.enche(); return; }
      var f = new A.Paginada(this.tipo, this.cat);
      if (it) { var n = f.acha(it.id, i); if (n >= 0) i = n; }
      var s = this.lista.host.scrollTop;
      this.lista.usa(f, i);
      this.lista.host.scrollTop = s;
      this.lista.mostra(this.lista.idx);
      this.lista.pinta();
      if (on && f.total && A.topo() === this.casca) this.lista.entra();
      this.cabeca();
    }
    segura(it) { if (favorita(it, this.tipo)) { this.casca.atualiza(); } }
    desmonta() { this.guarda(); this.lista = this.catsG = null; }
    arruma() { if (this.catsG) this.catsG.arruma(); if (this.lista) this.lista.arruma(); }
  }

  /* ---- Canais, Filmes e Séries ---- */
  class Catalogo extends ComCategorias {
    constructor(casca, tipo) { super(casca, tipo); this.recolhe = tipo === 'live'; this.aberta = true; }
    monta(corpo) {
      var me = this, vivo = this.recolhe;
      this.carregaCats();
      if (!this.cats.length) {
        corpo.appendChild(vazio({ live: 'Sua lista não tem canais', movie: 'Sua lista não tem filmes', series: 'Sua lista não tem séries' }[this.tipo],
          'Se deveria ter, atualize a lista em Configurações.'));
        return;
      }
      this.el = h('div', 'catalogo' + (vivo ? ' recolhe' : ''));
      var lado = h('aside', 'lado'), area = h('section', 'area'), hc = h('div', 'cats'), hl = h('div', 'itens'), cab = h('div', 'cabeca');
      this.abreB = h('button', 'abre-cats');
      this.abreB.tabIndex = -1;
      add(this.abreB, A.icon('volta'), h('span', '', 'Categorias'));
      this.abreB.addEventListener('click', function () { me.abreCats(); });
      this.tit = h('h1'); this.qtd = h('span', 'qtd'); this.foco = h('span', 'foco-nome');
      add(cab, vivo ? this.abreB : null, this.tit, this.qtd, this.foco);
      add(lado, hc); add(area, cab, hl);
      add(this.el, lado, area); corpo.appendChild(this.el);

      this.preve = A.debounce(function () { var c = me.catsG && me.catsG.item(); if (c) { me.escolhe(c.id); me.pintaSel(); } }, 240);
      this.catsG = new A.Grade(hc, {
        colunas: umaColuna, altura: function (w, r) { return (A.compacto ? 3.15 : 2.75) * r; }, vao: 0.125,
        cria: celCategoria(function () { return me.cat; }),
        ok: function (c) { me.confirma(c); },
        foca: function (c) { if (c.id !== me.cat) me.preve(); else me.preve.cancel(); }
      });
      this.lista = new A.Grade(hl, vivo ? {
        colunas: function (w) { return w >= 44 ? 2 : 1; }, altura: function (w, r) { return 3.5 * r; }, vao: 0.375,
        cria: celCanal,
        ok: function (it) { me.guarda(); abre(it, 'live', me.cat); }, segura: function (it) { me.segura(it); }
      } : {
        colunas: function (w) { return Math.max(3, Math.floor((w + 1) / 7.4)); },
        altura: function (w, r) { return w * 1.5 + 1.75 * r; }, vao: 1,
        cria: celPoster,
        ok: function (it) { me.guarda(); abre(it, me.tipo, me.cat); }, segura: function (it) { me.segura(it); },
        foca: function (it) { me.foco.textContent = it ? it.name : ''; }
      });
      this.casca.liga(this.catsG, { right: function () { me.confirma(me.catsG.item()); } });
      this.casca.liga(this.lista, { left: function () { me.abreCats(); } });
      this.estado();
      this.pintaCats();
      this.enche();
    }
    pintaCats() { this.catsG.usa(new A.Vetor(this.cats), Math.max(0, this.posCat())); }
    pintaSel() { this.catsG.repinta(); }
    estado() { this.el.classList.toggle('fechada', this.recolhe && !this.aberta); }
    cabeca() { this.tit.textContent = this.catAtual().name; this.qtd.textContent = unidade(this.tipo, this.lista.fonte.total); this.foco.textContent = ''; }
    confirma(c) {
      this.preve.cancel();
      this.escolhe(c.id);
      this.pintaSel();
      if (!this.lista.pode()) return;
      if (this.recolhe) { this.guarda(); this.aberta = false; this.estado(); this.lista.arruma(); }
      this.naLista = true;
      this.casca.vai(this.lista);
    }
    abreCats() {
      this.naLista = false;
      if (this.recolhe && !this.aberta) { this.aberta = true; this.estado(); this.arruma(); }
      this.casca.vai(this.catsG, Math.max(0, this.posCat()));
    }
    entra() {
      if (!this.catsG) return false;
      if (this.naLista && this.casca.vai(this.lista)) return true;
      return this.casca.vai(this.catsG, Math.max(0, this.posCat()));
    }
    volta() {
      if (this.lista && this.casca.zona === this.lista) { this.abreCats(); return true; }
      return false;
    }
    desmonta() {
      if (this.preve) this.preve.cancel();
      if (this.lista) this.naLista = this.recolhe ? !this.aberta : this.naLista;
      super.desmonta();
    }
  }

  /* ---- Esportes ---- */
  class Esportes extends ComCategorias {
    constructor(casca) { super(casca, 'sports'); }
    monta(corpo) {
      var me = this;
      this.carregaCats();
      this.el = h('div', 'esportes');
      corpo.appendChild(this.el);
      if (!this.cats.length) {
        var at = A.btn('botao', 'Atualizar lista', function () { A.recarrega(); });
        this.el.appendChild(vazio('Nenhum jogo na lista agora',
          'Aqui entram as categorias Jogos do Dia e Jogos ao Vivo da sua lista. Elas costumam mudar todo dia: atualize a lista para buscar os jogos de hoje.', at));
        this.fila = this.casca.liga(new A.Fixa(this.el));
        return;
      }
      var hf = h('div', 'filtros'), hl = h('div', 'itens');
      add(this.el, hf);
      if ((A.estado || {}).sportsFallback) this.el.appendChild(h('p', 'nota', 'Sua lista não traz Jogos do Dia. Estes são os canais de esporte.'));
      add(this.el, hl);
      this.lista = new A.Grade(hl, {
        colunas: function (w) { return w >= 40 ? 2 : 1; }, altura: function (w, r) { return (A.compacto ? 6.75 : 7.25) * r; }, vao: 0.875,
        cria: celJogo,
        ok: function (it) { me.guarda(); abre(it, 'sports', me.cat); }, segura: function (it) { me.segura(it); }
      });
      this.fila = new A.Faixa(hf, function (id) { me.escolhe(id); });
      this.casca.liga(this.fila, { down: function () { me.fila.marca(me.fila.cur, true); me.naLista = me.casca.vai(me.lista); } });
      this.casca.liga(this.lista, { up: function () { me.paraFiltros(); } });
      var ok = this.fila.tecla;
      this.fila.tecla = function (k) { var r = ok.call(me.fila, k); if (k === 'ok') me.naLista = me.casca.vai(me.lista); return r; };
      this.pintaCats();
      this.enche();
    }
    pintaCats() {
      var on = this.casca.zona === this.fila && this.fila;
      this.fila.monta(this.cats.map(function (c) {
        return { nome: c.id === 'all' ? 'Todos' : c.name, valor: c.id, vivo: /ao vivo|\blive\b/i.test(c.name) };
      }), this.cat);
      if (on && this.cats.length) this.fila.entra(this.fila.sel);
      else if (this.fila.sel) this.fila.mostra(this.fila.sel);
    }
    cabeca() {}
    paraFiltros() { this.naLista = false; this.casca.vai(this.fila, this.fila.sel); }
    entra() {
      if (this.naLista && this.lista && this.casca.vai(this.lista)) return true;
      return this.casca.vai(this.fila, this.fila.sel);
    }
    volta() { if (this.lista && this.casca.zona === this.lista) { this.paraFiltros(); return true; } return false; }
    arruma() { if (this.lista) this.lista.arruma(); }
  }

  /* ---- Busca ---- */
  class Busca {
    constructor(casca) { this.casca = casca; this.texto = ''; this.res = null; this.i = 0; this.naLista = false; }
    monta(corpo) {
      var me = this;
      this.el = h('div', 'busca');
      var cx = h('div', 'busca-campo');
      this.campo = h('input', 'campo');
      this.campo.type = 'text';
      this.campo.placeholder = 'Nome do canal, filme ou série';
      this.campo.setAttribute('aria-label', 'Buscar por nome');
      this.campo.setAttribute('autocomplete', 'off');
      this.campo.setAttribute('enterkeyhint', 'search');
      this.campo.setAttribute('data-f', '');
      this.campo.value = this.texto;
      add(cx, A.icon('busca'), this.campo);
      this.msg = h('p', 'busca-msg');
      this.msg.setAttribute('aria-live', 'polite');
      var hl = h('div', 'itens');
      add(this.el, cx, this.msg, hl); corpo.appendChild(this.el);
      this.lista = new A.Grade(hl, {
        colunas: function (w) { return w >= 40 ? 2 : 1; }, altura: function (w, r) { return 3.5 * r; }, vao: 0.375, cria: celBusca,
        ok: function (it) { me.i = me.lista.idx; abre(it, it.type, ''); },
        segura: function (it) { if (favorita(it, it.type)) me.lista.repinta(); }
      });
      this.campoZ = this.casca.liga(new A.Fixa(cx), { down: function () { me.agora(); me.naLista = me.casca.vai(me.lista); } });
      this.casca.liga(this.lista, { up: function () { me.naLista = false; me.casca.vai(me.campoZ); } });
      this.espera = A.debounce(function () { me.agora(); }, 350);
      this.campo.addEventListener('input', function () { me.espera(); });
      this.campo.aoEnter = function () { me.agora(); me.campo.blur(); me.naLista = me.casca.vai(me.lista); };
      this.pintaRes();
    }
    agora() {
      this.espera.cancel();
      var q = this.campo.value.trim();
      if (q === this.texto && this.res) return;
      this.texto = q; this.i = 0;
      this.res = q ? api.search(q, 120) : null;
      this.pintaRes();
    }
    pintaRes() {
      this.lista.usa(new A.Vetor(this.res || []), this.i);
      this.msg.textContent = !this.res ? 'Digite parte do nome para buscar em toda a lista.'
        : !this.res.length ? 'Nada com “' + this.texto + '”. Tente só uma parte do nome.'
          : this.res.length >= 120 ? 'Primeiros 120 resultados. Digite mais para afinar.' : A.plural(this.res.length, 'resultado', 'resultados');
    }
    entra() { if (this.naLista && this.casca.vai(this.lista)) return true; return this.casca.vai(this.campoZ); }
    volta() { if (this.casca.zona === this.lista) { this.naLista = false; return this.casca.vai(this.campoZ); } return false; }
    atualiza() {
      if (!this.texto) return;
      this.i = this.lista.idx;
      var on = this.lista.on;
      this.res = api.search(this.texto, 120);
      this.pintaRes();
      if (on && this.lista.pode() && A.topo() === this.casca) this.lista.entra();
    }
    desmonta() { this.espera.cancel(); this.agoraSemPintar(); this.i = this.lista.idx; }
    agoraSemPintar() { var q = this.campo.value.trim(); if (q !== this.texto) { this.texto = q; this.res = q ? api.search(q, 120) : null; } }
    arruma() { this.lista.arruma(); }
  }

  /* ---- Configurações ---- */
  class Ajustes {
    constructor(casca) { this.casca = casca; }
    monta(corpo) {
      var s = A.estado = api.state(), c = s.counts || {}, el = h('div', 'ajustes');
      var info = h('section', 'aj-info');
      add(info, h('h1', '', s.listName || 'Minha lista'), h('p', 'aj-quando', s.updatedAt ? 'Atualizada em ' + A.quando(s.updatedAt) : 'Ainda não atualizada'));
      var q = h('ul', 'aj-qtd');
      [['live', c.live], ['movie', c.movie], ['series', c.series]].forEach(function (p) { q.appendChild(h('li', '', unidade(p[0], p[1] || 0))); });
      add(info, q);
      var dica = h('p', 'aj-dica');
      add(dica, A.icon('estrela'), h('span', '', 'Para favoritar, segure o OK do controle (ou o dedo) sobre um canal, filme, série ou jogo.'));
      add(info, dica, h('p', 'aj-versao', 'PTV Player versão ' + (s.version || '1.0')));
      var ac = h('section', 'aj-acoes');
      add(ac,
        A.btn('botao', 'Atualizar lista', function () { A.recarrega(); }),
        A.btn('botao', 'Trocar lista', function () {
          A.dialogo('Trocar a lista?', 'A lista atual será substituída quando a nova terminar de carregar.', [
            { nome: 'Cancelar' }, { nome: 'Trocar lista', fn: function () { A.empilha(new Entrada(true)); } }]);
        }),
        A.btn('botao', 'Remover lista', function () {
          A.dialogo('Remover a lista?', 'Canais, filmes e séries saem deste aparelho. Para voltar a assistir, será preciso informar a lista de novo.', [
            { nome: 'Cancelar' }, { nome: 'Remover lista', perigo: true, fn: function () { api.remove(); A.verificaLista(); } }]);
        }));
      add(el, ac, info);
      corpo.appendChild(el);
      this.z = this.casca.liga(new A.Fixa(ac));
      if (this.ult) this.z.cur = ac.children[this.ult];
    }
    entra() { return this.casca.vai(this.z); }
    volta() { return false; }
    atualiza() { var on = this.casca.zona === this.z, c = this.casca.corpo; this.desmonta(); A.clear(c); this.monta(c); if (on) this.casca.zona = null; }
    desmonta() { this.ult = this.z.cur ? Array.prototype.indexOf.call(this.z.cur.parentNode.children, this.z.cur) : 0; }
    arruma() {}
  }

  /* ======== Página da série ======== */
  class Serie extends A.Vista {
    constructor(it) {
      super();
      var me = this, s = this.s = api.series(it.id);
      this.el = h('div', 'camada serie');
      if (!s || !s.seasons || !s.seasons.length) { this.semEpisodios = true; return; }
      s.type = 'series';
      var lado = h('aside', 'serie-lado'), cx = h('span', 'capa'), im = new A.Imagem(cx);
      cx.appendChild(h('span', 'capa-titulo', s.name));
      im.usa(s.logo || it.logo);
      this.favB = A.btn('botao', '', function () { favorita(s, 'series'); me.pintaFav(); });
      var v = h('button', 'serie-volta');
      v.tabIndex = -1; add(v, A.icon('volta'), h('span', '', 'Voltar'));
      v.addEventListener('click', function () { me.volta(); });
      add(lado, v, cx, this.favB);
      var area = h('section', 'serie-area'), hf = h('div', 'filtros'), hl = h('div', 'itens');
      var n = s.seasons.reduce(function (a, t) { return a + t.episodes.length; }, 0);
      add(area, h('h1', '', s.name), h('p', 'serie-qtd', A.plural(s.seasons.length, 'temporada', 'temporadas') + ', ' + A.plural(n, 'episódio', 'episódios')), hf, hl);
      add(this.el, lado, area);
      this.ladoZ = new A.Fixa(lado); this.faixa = new A.Faixa(hf, function (i) { me.temporada(i, 0); });
      this.lista = new A.Grade(hl, {
        colunas: umaColuna, altura: function (w, r) { return 3.5 * r; }, vao: 0.375,
        cria: function () {
          var el = h('button', 'linha ep'), num = h('span', 'canal-num'), nome = h('span', 'linha-nome'), b = barra();
          add(el, num, nome, b);
          return { el: el, usa: function (e) { num.textContent = e.ep || ''; nome.textContent = e.name; pct(b.firstChild, e.progress); } };
        },
        ok: function (e) { api.play('episode', e.id, ''); }
      });
      [this.ladoZ, this.faixa, this.lista].forEach(function (z) { z.vista = me; });
      this.ladoZ.borda = { right: function () { me.vai(me.lista); } };
      this.faixa.borda = { left: function () { me.vai(me.ladoZ); }, down: function () { me.faixa.marca(me.faixa.cur, true); me.vai(me.lista); } };
      this.lista.borda = { left: function () { me.vai(me.ladoZ); }, up: function () { me.vai(me.faixa, me.faixa.sel); } };
      this.pintaFav();
    }
    /* começa no episódio em andamento; sem nenhum, no primeiro */
    montou() {
      var t = 0, e = 0;
      this.s.seasons.forEach(function (te, i) { te.episodes.forEach(function (ep, j) { if (ep.progress > 0 && ep.progress < 0.95) { t = i; e = j; } }); });
      this.faixa.monta(this.s.seasons.map(function (x, i) { return { nome: 'Temporada ' + x.season, valor: i }; }), t);
      this.temporada(t, e);
      this.vai(this.lista);
      if (this.faixa.sel) this.faixa.mostra(this.faixa.sel);
    }
    temporada(i, e) { this.t = i; this.lista.usa(new A.Vetor(this.s.seasons[i].episodes), e); }
    pintaFav() { this.favB.textContent = this.s.fav ? 'Tirar dos favoritos' : 'Favoritar'; }
    tecla(k) { if (k === 'hold') { favorita(this.s, 'series'); this.pintaFav(); return; } super.tecla(k); }
    volta() { A.desempilha(this); A.casca.atualiza(); }
    atualiza() {
      var s = api.series(this.s.id);
      if (!s) return;
      s.type = 'series'; this.s = s;
      var i = this.lista.idx, r = this.lista.host.scrollTop;
      if (!s.seasons[this.t]) this.t = 0;
      this.temporada(this.t, i);
      this.lista.host.scrollTop = r;
      if (this.zona === this.lista) this.lista.entra();
      this.pintaFav();
    }
    /* a lista mudou por baixo: reencontra a série pelo nome ou fecha a página */
    renova() {
      var n = this.s.name, a = api.search(n, 60).filter(function (x) { return x.type === 'series' && x.name === n; })[0];
      if (!a) { A.desempilha(this); return; }
      this.s.id = a.id;
      this.atualiza();
    }
    redimensiona() { this.lista.arruma(); }
  }

  /* ======== Entrada: informar a lista ======== */
  class Entrada extends A.Vista {
    constructor(troca) {
      super();
      var me = this;
      this.troca = troca;
      this.el = h('div', 'entrada' + (troca ? ' camada' : ''));
      var esq = h('div', 'entrada-marca'), logo = h('img', 'marca');
      logo.src = 'img/logo.svg'; logo.alt = 'PTV Player';
      add(esq, logo, h('p', '', troca ? 'Informe a nova lista. A atual continua valendo até a nova carregar.' : 'Informe a lista do seu provedor para ver canais, filmes, séries e os jogos do dia.'));
      var f = h('div', 'entrada-form'), tabs = h('div', 'segmento');
      this.tM = A.btn('seg', 'Link M3U', function () { me.modo('m3u'); });
      this.tX = A.btn('seg', 'Usuário e senha', function () { me.modo('xtream'); });
      add(tabs, this.tM, this.tX);
      this.c = {
        url: campo('Link da lista', 'http://', 'url'), server: campo('Servidor', 'http://servidor:porta', 'url'),
        user: campo('Usuário', '', 'text'), pass: campo('Senha', '', 'password'), name: campo('Nome da lista (opcional)', 'Minha lista', 'text')
      };
      this.g = h('div', 'campos');
      add(this.g, this.c.url.cx, this.c.server.cx, this.c.user.cx, this.c.pass.cx, this.c.name.cx);
      this.erroEl = h('p', 'erro'); this.erroEl.setAttribute('role', 'alert'); this.erroEl.hidden = true;
      this.go = A.btn('botao principal', 'Carregar lista', function () { me.envia(); });
      add(f, tabs, this.g, this.erroEl, this.go);
      add(this.el, esq, f);
      this.z = new A.Fixa(f);
      this.z.vista = this;
      Object.keys(this.c).forEach(function (k) {
        me.c[k].inp.aoEnter = function () { me.c[k].inp.blur(); if (!me.z.tecla('right')) me.z.tecla('down'); };
      });
      this.modo('m3u');
    }
    montou() { this.vai(this.z); }
    modo(m) {
      this.m = m;
      var x = m === 'xtream', c = this.c;
      this.tM.classList.toggle('sel', !x); this.tX.classList.toggle('sel', x);
      this.tM.setAttribute('aria-pressed', String(!x)); this.tX.setAttribute('aria-pressed', String(x));
      c.url.cx.hidden = x;
      c.server.cx.hidden = c.user.cx.hidden = c.pass.cx.hidden = !x;
      this.g.classList.toggle('dois', x);
      this.erro('');
    }
    erro(t) { this.erroEl.textContent = t; this.erroEl.hidden = !t; }
    falta(k, t) { this.erro(t); this.vai(this.z, this.c[k].inp); }
    envia() {
      var c = this.c, v = function (k) { return c[k].inp.value.trim(); }, n = v('name') || 'Minha lista', me = this;
      function http(u) { return /^[a-z]+:\/\//i.test(u) ? u : 'http://' + u; }
      this.erro('');
      if (this.m === 'm3u') {
        if (!v('url') || /\s/.test(v('url')) || !/^https?:\/\/[^\/]+/i.test(http(v('url')))) return this.falta('url', 'Informe o link completo da lista. Ele começa com http:// ou https://');
        A.carregando(this, function () { api.m3u(n, http(v('url'))); });
      } else {
        if (!v('server') || /\s/.test(v('server')) || !/^https?:\/\/[^\/]+/i.test(http(v('server')))) return this.falta('server', 'Informe o endereço do servidor, por exemplo http://servidor:8080');
        if (!v('user')) return this.falta('user', 'Informe o usuário.');
        if (!v('pass')) return this.falta('pass', 'Informe a senha.');
        A.carregando(this, function () { api.xtream(n, http(v('server')), v('user'), me.c.pass.inp.value.trim()); });
      }
    }
    falhou(m) { this.erro(m); this.vai(this.z, this.go); }
    volta() { if (this.troca) A.desempilha(this); else A.confirmaSaida(); }
  }
  function campo(rot, dica, tipo) {
    var cx = h('label', 'cx'), inp = h('input', 'campo');
    inp.type = tipo === 'url' ? 'text' : tipo;
    if (tipo === 'url') inp.setAttribute('inputmode', 'url');
    inp.placeholder = dica;
    inp.setAttribute('autocomplete', 'off'); inp.setAttribute('autocapitalize', 'off'); inp.spellcheck = false;
    inp.setAttribute('enterkeyhint', 'next');
    inp.setAttribute('data-f', '');
    add(cx, h('span', 'rotulo', rot), inp);
    return { cx: cx, inp: inp };
  }

  /* ======== Progresso ======== */
  class Progresso extends A.Vista {
    constructor(titulo) {
      super();
      this.el = h('div', 'camada progresso');
      this.n = h('p', 'prog-num', 'Conectando');
      this.n.setAttribute('aria-live', 'polite');
      var t = h('div', 'trilho'); t.appendChild(h('i'));
      add(this.el, h('h1', '', titulo), this.n, t, h('p', 'prog-dica', 'Listas grandes podem levar alguns minutos.'));
    }
    conta(n) { this.n.textContent = n === 1 ? '1 item lido' : A.num(n) + ' itens lidos'; }
    volta() { A.confirmaSaida(); }
  }

  /* ======== Diálogo ======== */
  class Dialogo extends A.Vista {
    constructor(titulo, texto, botoes) {
      super();
      var me = this, cx = h('div', 'dialogo'), bs = h('div', 'dialogo-bs');
      this.el = h('div', 'camada veu');
      cx.setAttribute('role', 'alertdialog'); cx.setAttribute('aria-label', titulo);
      botoes.forEach(function (b) {
        bs.appendChild(A.btn('botao' + (b.perigo ? ' perigo' : ''), b.nome, function () { A.desempilha(me); if (b.fn) b.fn(); }));
      });
      add(cx, h('h2', '', titulo), texto ? h('p', '', texto) : null, bs);
      this.el.appendChild(cx);
      this.z = new A.Fixa(bs); this.z.vista = this;
    }
    montou() { this.vai(this.z); }
    volta() { A.desempilha(this); }
  }

  A.Casca = Casca; A.Entrada = Entrada; A.Progresso = Progresso; A.Dialogo = Dialogo;
}());
