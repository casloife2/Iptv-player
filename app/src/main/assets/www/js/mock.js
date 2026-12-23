/* Só no navegador: imita a ponte nativa com dados inventados. No app, window.PTV já existe e nada aqui roda.
   ?vazio  começa sem lista        ?semjogos  sem Jogos do Dia (sportsFallback)
   ?semesportes  nenhuma categoria de esporte        ?abrindo  lista salva abrindo, sem evento ready        ?tv  isTv = true
   Teclado: setas, Enter (segurar = OK longo), Esc ou Backspace = Voltar, M = menu, F = favoritar.
   Na entrada, um link contendo "erro" simula falha. */
(function () {
  'use strict';
  if (window.PTV) return;
  var Q = location.search, tem = function (p) { return Q.indexOf(p) >= 0; };
  var semJogos = tem('semjogos'), semEsporte = tem('semesportes');
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function de(a) { return a[Math.floor(rnd() * a.length)]; }
  function dois(n) { return (n < 10 ? '0' : '') + n; }
  function svg(w, h, corpo) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">' + corpo + '</svg>'); }
  function hsl(h, s, l) { return 'hsl(' + h + ',' + s + '%,' + l + '%)'; }
  function logoCanal(n, i) {
    var c = i * 47 % 360, t = n.split(' ')[0].slice(0, 6);
    return svg(120, 72, '<rect width="120" height="72" rx="10" fill="' + hsl(c, 55, 38) + '"/><circle cx="104" cy="16" r="26" fill="' + hsl(c + 40, 60, 55) + '" opacity=".6"/><text x="60" y="46" font-family="sans-serif" font-weight="700" font-size="26" fill="#fff" text-anchor="middle">' + t + '</text>');
  }
  function capa(n, i) {
    var c = i * 71 % 360, f = i % 3, p = n.split(' '), forma = f === 0 ? '<circle cx="150" cy="120" r="74" fill="' + hsl(c + 30, 70, 62) + '"/><path d="M0 220L80 130L150 210L210 150L240 190V360H0Z" fill="' + hsl(c, 50, 16) + '"/>'
      : f === 1 ? '<path d="M0 0H240L0 260Z" fill="' + hsl(c + 180, 45, 48) + '"/><circle cx="70" cy="210" r="46" fill="' + hsl(c + 200, 60, 70) + '"/>'
        : '<g fill="' + hsl(c + 60, 55, 58) + '"><rect x="24" y="30" width="34" height="210"/><rect x="74" y="70" width="34" height="170"/><rect x="124" y="16" width="34" height="224"/><rect x="174" y="96" width="34" height="144"/></g>';
    return svg(240, 360, '<rect width="240" height="360" fill="' + hsl(c, 45, 28) + '"/>' + forma + '<text x="18" y="296" font-family="sans-serif" font-weight="700" font-size="25" fill="#fff">' + p.slice(0, 2).join(' ') + '</text><text x="18" y="326" font-family="sans-serif" font-weight="700" font-size="25" fill="#fff">' + p.slice(2, 4).join(' ') + '</text>');
  }

  var seq = 1, db = { live: [], movie: [], series: [], sports: [] }, cats = { live: [], movie: [], series: [], sports: [] }, porId = {}, eps = {}, recentes = { live: [], movie: [], series: [] };
  function poe(tipo, cat, o) { o.id = seq++; o.type = tipo; o.cat = cat; o.fav = false; o.progress = o.progress || 0; db[tipo].push(o); porId[o.id] = o; return o; }
  function novaCat(tipo, nome) { var id = 'c' + (cats[tipo].length + 1); cats[tipo].push({ id: id, name: nome }); return id; }

  function gera() {
    var A1 = ['Canal', 'Rede', 'TV', 'Sinal', 'Onda', 'Tela'], B1 = ['Aurora', 'Mirante', 'Farol', 'Jatobá', 'Litoral', 'Serrano', 'Cometa', 'Varanda', 'Bússola', 'Girassol'], C1 = ['HD', 'FHD', '4K', 'SD', 'Leste', 'Sul'];
    var num = 1, i, c;
    [['Abertos', 46], ['Notícias', 28], ['Esportes', 64], ['Infantil', 35], ['Documentários', 41], ['Variedades com um nome de categoria bem comprido', 22], ['Música', 30], ['Regionais', 3000], ['Rádios', 18], ['Cultura', 12], ['Religiosos', 25], ['Agro', 9]].forEach(function (g) {
      c = novaCat('live', g[0]);
      for (i = 0; i < g[1]; i++) {
        var n = de(A1) + ' ' + de(B1) + ' ' + de(C1);
        if (i === 3) n = 'Canal com nome muito comprido para testar o corte da linha <b>HD</b> 1080p H265';
        poe('live', c, { num: num++, name: n, logo: i % 9 === 4 ? '' : i % 13 === 6 ? 'http://127.0.0.1:9/x.png' : logoCanal(n.split(' ')[1], num) });
      }
    });
    var F1 = ['O Segredo', 'A Última Estação', 'Noite', 'O Jardim', 'Carta', 'Voo Rasante', 'A Casa', 'Sombras', 'O Relojoeiro', 'Maré Alta'], F2 = ['de Vidro', 'do Norte', 'sem Fim', 'das Marés', 'para Helena', 'em Chamas', 'do Deserto', 'da Montanha'];
    [['Lançamentos', 60], ['Ação', 220], ['Comédia', 180], ['Drama', 3000], ['Terror', 90], ['Animação', 75], ['Documentário', 40]].forEach(function (g) {
      c = novaCat('movie', g[0]);
      for (i = 0; i < g[1]; i++) { var n = de(F1) + ' ' + de(F2); poe('movie', c, { name: n + (i % 4 ? '' : ' (20' + dois(10 + i % 15) + ')'), logo: i % 11 === 5 ? '' : i % 17 === 8 ? 'http://127.0.0.1:9/y.png' : capa(n, seq) }); }
    });
    var S1 = ['Distrito', 'Os Vizinhos', 'Fronteira', 'Turno', 'Arquivo', 'Vale', 'Cidade'], S2 = ['Submerso', 'da Rua Nove', 'Azul', 'da Noite', 'Perdido', 'dos Ventos', 'Zero'];
    [['Suspense', 40], ['Humor', 32], ['Novelas', 25], ['Infantis', 28]].forEach(function (g) {
      c = novaCat('series', g[0]);
      for (i = 0; i < g[1]; i++) { var n = de(S1) + ' ' + de(S2); poe('series', c, { name: n, logo: i % 10 === 7 ? '' : capa(n, seq), episodes: 0 }); }
    });
    db.series.forEach(function (s, k) {
      s.seasons = [];
      for (var t = 1; t <= 1 + k % 9; t++) {
        var l = [], q = 6 + (k + t) % 9;
        for (var e = 1; e <= q; e++) { var o = { id: seq++, name: e % 5 ? 'Episódio ' + e : 'Episódio ' + e + ': o dia em que tudo mudou de lugar', ep: e, progress: 0, serie: s }; eps[o.id] = o; l.push(o); }
        s.seasons.push({ season: t, episodes: l }); s.episodes += q;
      }
    });
    if (semEsporte) return;
    if (semJogos) {
      c = novaCat('sports', 'Esportes');
      for (i = 0; i < 40; i++) { var ne = 'Arena ' + de(B1) + ' ' + (i + 1); poe('sports', c, { name: ne, home: '', away: '', time: '', info: '', logo: logoCanal('Arena', i) }); }
      return;
    }
    var T = ['Serra Azul', 'Porto Fino', 'União Candeal', 'Atlético Miraluz', 'Estrela do Vale', 'Real Pedregal', 'Vila Norte', 'Independente da Barra Grande', 'Ribeirão Alto', 'Tamanduá', 'Costa Verde', 'Lagoa Clara'];
    var K = ['Copa das Serras', 'Liga do Litoral', 'Taça Horizonte', 'Torneio de Inverno'];
    [['Jogos do Dia', 34], ['Jogos ao Vivo', 9], ['Jogos de Amanhã', 14]].forEach(function (g) {
      c = novaCat('sports', g[0]);
      for (i = 0; i < g[1]; i++) {
        var h = de(T), a = de(T); while (a === h) a = de(T);
        var hora = dois(11 + Math.floor(i / 3) % 12) + ':' + (i % 2 ? '30' : '00'), k = de(K);
        if (i % 8 === 5) poe('sports', c, { name: i % 16 === 5 ? 'Pré-jogo e melhores momentos da rodada' : 'Arena Cometa 24 horas', home: '', away: '', time: '', info: k, logo: logoCanal('Arena', i) });
        else poe('sports', c, { name: h + ' x ' + a, home: h, away: a, time: i === 6 ? '' : hora, info: i % 3 ? k + ' | Arena ' + de(B1) : k, logo: i % 4 === 3 ? '' : logoCanal('Arena', i) });
      }
    });
  }
  gera();
  /* um pouco de histórico */
  db.movie.slice(4, 9).forEach(function (m, i) { m.progress = 0.15 + i * 0.18; recentes.movie.push(m); });
  db.movie[2].fav = db.live[5].fav = db.live[9].fav = db.series[1].fav = true;
  recentes.live = db.live.slice(20, 24);
  db.series[3].seasons[1].episodes[4].progress = 0.4; db.series[3].progress = 0.4; recentes.series.push(db.series[3]);

  var abrindo = tem('abrindo');
  if (abrindo) setTimeout(function () { abrindo = st.loading = false; }, 1500);
  var st = { hasList: !tem('vazio'), loading: abrindo, listName: 'Lista de demonstração', updatedAt: Date.now() - 5400000 };
  function estado() {
    var z = !st.hasList || abrindo;
    return { hasList: st.hasList, loading: st.loading, listName: st.hasList ? st.listName : '', counts: { live: z ? 0 : db.live.length, movie: z ? 0 : db.movie.length, series: z ? 0 : db.series.length, sports: z ? 0 : db.sports.length }, updatedAt: st.updatedAt, isTv: tem('tv'), version: '1.0 (demonstração)', sportsFallback: semJogos };
  }
  function filtra(t, c) {
    if (c === 'all') return db[t];
    if (c === 'fav') return db[t].filter(function (x) { return x.fav; });
    if (c === 'recent') return recentes[t] || [];
    return db[t].filter(function (x) { return x.cat === c; });
  }
  function sai(x) {
    var o = { id: x.id, type: x.type, name: x.name, logo: x.logo, fav: x.fav, progress: x.progress };
    if (x.type === 'live') o.num = x.num;
    if (x.type === 'series') o.episodes = x.episodes;
    if (x.type === 'sports') { o.home = x.home; o.away = x.away; o.time = x.time; o.info = x.info; }
    return o;
  }
  function carga(nome, falha) {
    var n = 0, total = 24860;
    st.loading = true;
    var t = setInterval(function () {
      n += 1730;
      if (falha && n > 5000) { clearInterval(t); st.loading = false; window.ptvEvent('error', { message: 'O servidor não respondeu. Confira o link e a internet e tente de novo.' }); return; }
      if (n < total) { window.ptvEvent('progress', { count: n }); return; }
      clearInterval(t);
      st.loading = false; st.hasList = true; st.updatedAt = Date.now();
      if (nome) st.listName = nome;
      window.ptvEvent('ready', estado());
    }, 130);
  }

  var J = JSON.stringify;
  window.PTV = {
    __mock: true,
    getState: function () { return J(estado()); },
    loadM3u: function (n, u) { carga(n, /erro/.test(u)); },
    loadXtream: function (n, s) { carga(n, /erro/.test(s)); },
    reload: function () { carga(null, false); },
    removeList: function () { st.hasList = false; },
    getCategories: function (t) {
      if (!db[t].length) return '[]';
      var r = [], f = filtra(t, 'fav').length, v = filtra(t, 'recent').length;
      if (f) r.push({ id: 'fav', name: 'Favoritos', count: f });
      if (v) r.push({ id: 'recent', name: t === 'live' ? 'Vistos por último' : 'Continuar assistindo', count: v });
      r.push({ id: 'all', name: 'Tudo', count: db[t].length });
      return J(r.concat(cats[t].map(function (c) { return { id: c.id, name: c.name, count: filtra(t, c.id).length }; })));
    },
    getItems: function (t, c, o, l) { var v = filtra(t, c); return J({ total: v.length, items: v.slice(o, o + l).map(sai) }); },
    getSeries: function (id) {
      var s = porId[id];
      return J({ id: s.id, name: s.name, logo: s.logo, fav: s.fav, seasons: s.seasons.map(function (t) { return { season: t.season, episodes: t.episodes.map(function (e) { return { id: e.id, name: e.name, ep: e.ep, progress: e.progress }; }) }; }) });
    },
    search: function (q, n) {
      q = q.toLowerCase();
      return J(db.live.concat(db.movie, db.series).filter(function (x) { return x.name.toLowerCase().indexOf(q) >= 0; }).slice(0, n).map(sai));
    },
    play: function (t, id) { abrePlayer(t, id); },
    toggleFav: function (t, id) { return (porId[id].fav = !porId[id].fav); },
    showKeyboard: function () {},
    exit: function () { document.body.setAttribute('data-saiu', '1'); if (window.console) console.log('PTV.exit()'); }
  };

  /* ---- Player de mentira ---- */
  var player = null, tocando = null;
  function abrePlayer(t, id) {
    var x = t === 'episode' ? eps[id] : porId[id];
    tocando = x;
    player = document.createElement('div');
    player.id = 'mock-player';
    player.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:99;background:#000;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font:1.25rem sans-serif;text-align:center';
    var a = document.createElement('p'), b = document.createElement('p');
    a.textContent = 'Reproduzindo: ' + (x.serie ? x.serie.name + ', ' : '') + x.name;
    b.textContent = 'Player de demonstração. Voltar (Esc) ou um toque fecha.';
    b.style.opacity = '.7';
    player.appendChild(a); player.appendChild(b);
    player.addEventListener('click', fechaPlayer);
    document.body.appendChild(player);
  }
  function fechaPlayer() {
    var x = tocando, s = x.serie || x, l = recentes[s.type];
    if (s.type === 'movie' || s.type === 'series') { x.progress = Math.min(0.9, (x.progress || 0) + 0.25); s.progress = x.progress; }
    if (l) { if (l.indexOf(s) >= 0) l.splice(l.indexOf(s), 1); l.unshift(s); }
    document.body.removeChild(player); player = null;
    window.ptvEvent('resume', {});
  }

  /* ---- Teclado do computador -> controle ---- */
  var T = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'back', Backspace: 'back', m: 'menu', f: 'hold' }, tOk = 0, segurou = false;
  window.addEventListener('keydown', function (ev) {
    var k = T[ev.key], ed = document.activeElement && document.activeElement.tagName === 'INPUT';
    if (player) { ev.preventDefault(); ev.stopPropagation(); if (k === 'back' && !ev.repeat) fechaPlayer(); return; }
    if (ed) {
      if (ev.key === 'Escape') { ev.preventDefault(); document.activeElement.blur(); return; }
      if (k !== 'up' && k !== 'down') return;
    }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      if (!ev.repeat) { segurou = false; clearTimeout(tOk); tOk = setTimeout(function () { segurou = true; tOk = 0; window.ptvKey('hold'); }, 550); }
      return;
    }
    if (k) { ev.preventDefault(); window.ptvKey(k); }
  }, true);
  window.addEventListener('keyup', function (ev) {
    if (ev.key !== 'Enter' || !tOk) return;
    clearTimeout(tOk); tOk = 0;
    ev.preventDefault();
    if (!segurou && !player) window.ptvKey('ok');
  }, true);
}());
