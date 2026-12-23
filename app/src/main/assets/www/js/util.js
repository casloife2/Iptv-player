/* Utilidades: ponte nativa, DOM, imagens da lista e unidade de medida. ES2015 no máximo. */
(function () {
  'use strict';
  var A = window.APP = {};

  /* ---- Ponte ---- */
  function call(name, args, fallback) {
    try {
      var r = window.PTV[name].apply(window.PTV, args || []);
      if (r === undefined || r === null || r === '') return fallback;
      return typeof r === 'string' ? JSON.parse(r) : r;
    } catch (e) {
      if (window.console) console.error('PTV.' + name, e);
      return fallback;
    }
  }
  A.api = {
    state: function () { return call('getState', [], {}) || {}; },
    cats: function (t) { return call('getCategories', [t], []) || []; },
    items: function (t, c, o, l) { return call('getItems', [t, c, o, l], null) || { total: 0, items: [] }; },
    series: function (id) { return call('getSeries', [id], null); },
    search: function (q, n) { return call('search', [q, n], []) || []; },
    fav: function (t, id) { return !!call('toggleFav', [t, id], false); },
    play: function (t, id, c) { call('play', [t, id, c || '']); },
    m3u: function (n, u) { call('loadM3u', [n, u]); },
    xtream: function (n, s, u, p) { call('loadXtream', [n, s, u, p]); },
    reload: function () { call('reload'); },
    remove: function () { call('removeList'); },
    keyboard: function () { call('showKeyboard'); },
    exit: function () { call('exit'); }
  };
  A.mock = !!(window.PTV && window.PTV.__mock);

  /* ---- DOM ---- */
  A.h = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    if (tag === 'button') e.type = 'button';
    return e;
  };
  A.add = function (p) {
    for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]);
    return p;
  };
  A.clear = function (e) { while (e.firstChild) e.removeChild(e.firstChild); };
  A.btn = function (cls, text, fn) {
    var b = A.h('button', cls, text);
    b.setAttribute('data-f', '');
    if (fn) b.addEventListener('click', fn);
    return b;
  };
  var ICONS = {
    busca: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    ajustes: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
    estrela: 'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
    volta: 'M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z'
  };
  A.icon = function (name) {
    var ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('class', 'ico ico-' + name);
    s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', ICONS[name]);
    s.appendChild(p);
    return s;
  };
  A.num = function (n) { return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  A.plural = function (n, um, muitos) { return A.num(n) + ' ' + (n === 1 ? um : muitos); };
  A.quando = function (ms) {
    if (!ms) return 'ainda não atualizada';
    var d = new Date(ms), z = function (v) { return (v < 10 ? '0' : '') + v; };
    return z(d.getDate()) + '/' + z(d.getMonth() + 1) + '/' + d.getFullYear() + ' às ' + z(d.getHours()) + ':' + z(d.getMinutes());
  };
  A.debounce = function (fn, ms) {
    var t = 0;
    var f = function () { clearTimeout(t); t = setTimeout(fn, ms); };
    f.cancel = function () { clearTimeout(t); };
    return f;
  };

  /* ---- Imagens vindas da lista: só http(s); SVG embutido apenas com o mock ligado ---- */
  var falhou = {}, fila = [], tFila = 0;
  function segura(u) {
    if (typeof u !== 'string' || !u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    if (A.mock && u.indexOf('data:image/svg+xml') === 0) return u;
    return '';
  }
  function esvazia() {
    var f = fila; fila = [];
    f.forEach(function (x) { x.carrega(); });
  }
  /* Só busca as imagens quando a rolagem para, para não travar TV Box fraca. */
  A.agendaImagens = function () { clearTimeout(tFila); tFila = setTimeout(esvazia, 90); };
  A.esqueceFalhas = function () { falhou = {}; };
  /* caixa recebe a classe "com-img" quando a imagem aparece; sem ela, vale o que estiver por baixo. */
  A.Imagem = function (caixa) {
    var img = null, cur = '', me = this;
    me.usa = function (u) {
      u = segura(u);
      if (falhou[u]) u = '';
      if (u === cur) return;
      cur = u;
      caixa.classList.remove('com-img');
      if (img) { caixa.removeChild(img); img.onload = img.onerror = null; img.removeAttribute('src'); img = null; }
      if (u) { fila.push(me); A.agendaImagens(); }
    };
    me.carrega = function () {
      if (!cur || img) return;
      var u = cur;
      img = new Image();
      img.alt = '';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.onload = function () { if (u === cur) caixa.classList.add('com-img'); };
      img.onerror = function () {
        falhou[u] = 1;
        if (u === cur && img) { caixa.removeChild(img); img = null; cur = ''; }
      };
      caixa.appendChild(img);
      img.src = u;
    };
  };

  /* ---- Medida: 1rem proporcional à altura da tela ---- */
  A.rem = 16;
  A.compacto = false;
  A.mede = function () {
    var h = window.innerHeight, w = window.innerWidth, st = A.estado || {};
    if (A.mock) document.body.classList.toggle('em-pe', w < h);
    A.compacto = h < 480 && !st.isTv;
    A.rem = A.compacto ? Math.max(14, Math.min(16, h / 26)) : Math.max(13, h / 33.75);
    document.documentElement.style.fontSize = A.rem + 'px';
    document.body.classList.toggle('compacto', A.compacto);
  };
}());
