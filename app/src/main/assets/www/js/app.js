/* Partida, pilha de camadas, eventos do nativo e teclas. */
(function () {
  'use strict';
  var A = window.APP, api = A.api, raiz = document.getElementById('raiz'), aviso = document.getElementById('aviso');
  var base = null, pilha = [], prog = null, origem = null, tAviso = 0;

  A.topo = function () { return pilha[pilha.length - 1] || base; };
  A.empilha = function (v) {
    if (v.semEpisodios) { A.dialogo('Sem episódios', 'A lista não trouxe os episódios desta série.', [{ nome: 'Fechar' }]); return; }
    A.topo().dorme();
    pilha.push(v);
    raiz.appendChild(v.el);
    if (v.montou) v.montou();
  };
  A.desempilha = function (v) {
    var i = pilha.indexOf(v);
    if (i < 0) return;
    var eraTopo = v === A.topo();
    pilha.splice(i, 1);
    raiz.removeChild(v.el);
    if (eraTopo) A.topo().acorda();
  };
  function troca(v) {
    pilha = []; prog = null;
    A.clear(raiz);
    base = v;
    A.casca = v instanceof A.Casca ? v : null;
    raiz.appendChild(v.el);
    if (v.montou) v.montou();
  }
  function abreCasca(aba) {
    var c = new A.Casca();
    troca(c);
    c.mostra(aba || 'live');
    c.entraTela();
  }
  A.dialogo = function (t, x, b) { A.empilha(new A.Dialogo(t, x, b)); };
  A.confirmaSaida = function () {
    A.dialogo('Sair do PTV Player?', '', [{ nome: 'Sair', fn: api.exit }, { nome: 'Continuar no app' }]);
  };
  A.avisa = function (t) {
    aviso.textContent = t;
    aviso.classList.add('ver');
    clearTimeout(tAviso);
    tAviso = setTimeout(function () { aviso.classList.remove('ver'); }, 2200);
  };

  /* ---- Carga da lista ---- */
  A.carregando = function (de, fn, titulo) {
    origem = de;
    if (!prog) { prog = new A.Progresso(titulo || (de ? 'Carregando a lista' : 'Atualizando a lista')); A.empilha(prog); }
    fn();
    vigia(prog, 0, 0);
  };
  /* O evento "ready" ou "error" pode se perder (página ainda abrindo): confere o estado de tempos em tempos. */
  function vigia(p, parado, voltas) {
    setTimeout(function () {
      if (prog !== p) return;
      var s = api.state();
      parado = s.loading ? 0 : parado + 1;
      if (parado >= 2 && voltas >= 3) {
        if (s.hasList) window.ptvEvent('ready', s);
        else window.ptvEvent('error', {});
        return;
      }
      vigia(p, parado, voltas + 1);
    }, 700);
  }
  A.recarrega = function () { A.carregando(null, api.reload); };
  A.verificaLista = function () {
    A.estado = api.state();
    if (!A.estado.hasList && !(base instanceof A.Entrada)) troca(new A.Entrada(false));
  };

  window.ptvEvent = function (nome, o) {
    o = o || {};
    if (nome === 'progress') { if (prog) prog.conta(o.count || 0); return; }
    if (nome === 'ready') {
      var carregava = !!prog;
      A.estado = o.counts ? o : api.state();
      A.esqueceFalhas();
      A.mede();
      if (!A.estado.hasList) { if (!(base instanceof A.Entrada)) troca(new A.Entrada(false)); return; }
      if (carregava || !A.casca) {
        var aba = carregava && !origem && A.casca ? A.casca.atual : '';
        abreCasca(aba);
        if (aba) A.avisa('Lista atualizada');
      } else {                                  /* atualização silenciosa do nativo: os ids podem ter mudado */
        pilha.slice().forEach(function (v) { if (v.renova) v.renova(); });
        A.casca.atualiza();
      }
      origem = null;
      return;
    }
    if (nome === 'error') {
      var m = o.message || 'Não foi possível carregar a lista. Confira a internet e os dados informados.', de = origem;
      origem = null;
      if (prog) {
        while (A.topo() !== prog) A.desempilha(A.topo());   /* fecha a confirmação de saída, se estiver aberta */
        var p = prog; prog = null;
        A.desempilha(p);
      }
      if (de) de.falhou(m);
      else if (base instanceof A.Entrada) base.falhou(m);
      else if (base) A.dialogo('A lista não foi atualizada', m, [{ nome: 'Fechar' }]);
      else { troca(new A.Entrada(false)); base.falhou(m); }
      return;
    }
    if (nome === 'resume') {
      if (A.casca) A.casca.atualiza();
      pilha.forEach(function (v) { if (v.atualiza) v.atualiza(); });
    }
  };
  window.ptvKey = function (k) {
    document.body.classList.remove('toque');
    var t = A.topo();
    if (t) t.tecla(k);
  };

  /* ---- Entrada de texto e toque ---- */
  document.addEventListener('keydown', function (ev) {
    var e = A.editando();
    if (e && (ev.key === 'Enter' || ev.keyCode === 13) && e.aoEnter) { ev.preventDefault(); e.aoEnter(); }
  });
  document.addEventListener('touchstart', function () { document.body.classList.add('toque'); }, { passive: true });
  document.addEventListener('contextmenu', function (ev) { if (ev.target.tagName !== 'INPUT') ev.preventDefault(); });

  var larg = 0;
  window.addEventListener('resize', function () {
    var e = A.editando();
    if (e && window.innerWidth === larg) {      /* teclado abriu: mantém a escala e mostra o campo */
      setTimeout(function () { if (A.editando()) A.editando().scrollIntoView(false); }, 60);
      return;
    }
    larg = window.innerWidth;
    A.mede();
    if (A.casca) A.casca.redimensiona();
    pilha.forEach(function (v) { if (v.redimensiona) v.redimensiona(); });
  });

  /* ---- Partida ---- */
  A.estado = api.state();
  larg = window.innerWidth;
  A.mede();
  var qtd = A.estado.counts || {};
  if (A.estado.hasList && !(A.estado.loading && !qtd.live && !qtd.movie && !qtd.series)) abreCasca();
  else {
    troca(new A.Entrada(false));
    if (A.estado.loading) A.carregando(base, function () {}, 'Abrindo a sua lista');
  }
}());
