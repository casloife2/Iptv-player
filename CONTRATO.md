# PTV Player: contrato entre as partes

App Android (TV Box, Android TV, celular SEMPRE na horizontal). Interface em HTML/CSS/JS local num WebView
(`app/src/main/assets/www`), nativo em Java, vídeo no Media3/ExoPlayer em tela cheia nativa. Textos em pt-BR.

## Donos dos arquivos (ninguém edita o do outro)
- Identidade: `www/css/tokens.css`, `www/img/*`, `res/mipmap-*`, `res/drawable/{banner,logo*,ic_*}`, `res/values/colors.xml`
- Interface: `www/index.html`, `www/css/app.css`, `www/js/*.js`
- Nativo: `*.java`, manifest, gradle, workflow, `res/layout`, `res/xml`, demais `res/values`

## Tokens (tokens.css, em :root)
--bg --surface --surface-2 --line --text --text-dim --accent --on-accent --live (vermelho/sinal AO VIVO)
--focus (cor do foco do controle remoto, visível a 3 m) --font-ui --font-display --radius --radius-lg --ease
Identidade pode acrescentar tokens. Interface não usa cor nem fonte fora dos tokens.
Imagens: `img/logo.svg` (horizontal símbolo+nome, transparente, texto em curvas), `img/simbolo.svg` (quadrado).
colors.xml: bg, surface, text, text_dim, accent, on_accent, live, focus (mesmos valores).
res/mipmap: ic_launcher (webp ou png mdpi..xxxhdpi) + `mipmap-anydpi-v26/ic_launcher.xml` adaptativo
(drawable/ic_launcher_foreground, color ou drawable de fundo). `res/drawable-xhdpi/banner.png` 320x180 OPACO com o nome.

## Compatibilidade do WebView
TV Box barata traz Chromium antigo (~61). JS: ES2015 no máximo (sem ?., ??, async/await, replaceAll, spread de objeto).
CSS: sem gap em flex, inset, aspect-ratio, :is, :has, clamp/min/max, :focus-visible, backdrop-filter. gap em grid: usar grid-gap.
Sem biblioteca, sem rede (fora os logos da lista). Só transform/opacity em animação.

## Tamanhos de tela (px CSS)
TV 960x540 (mais comum), 1280x720, 1920x1080; celular 640x360, 800x360, 915x412. Escala por rem calculado da altura.
TV: margem segura de 5%. Celular: respeitar env(safe-area-inset-*).

## Ponte nativa: window.PTV (métodos síncronos; retornam STRING JSON salvo indicado)
type = "live" | "movie" | "series" | "sports"
- getState() -> {hasList, loading, listName, counts:{live,movie,series,sports}, updatedAt(ms), isTv, version, sportsFallback}
  sportsFallback=true: lista não tem Jogos do Dia/Ao Vivo, e Esportes mostra as categorias de esporte comuns.
- loadM3u(name, url)  loadXtream(name, server, user, pass)  reload()  removeList()   (void; resposta por evento)
- getCategories(type) -> [{id, name, count}]; ids especiais já incluídos no topo quando têm itens:
  "fav" Favoritos, "recent" (Continuar assistindo em movie/series, Vistos por último em live), "all" Tudo
- getItems(type, catId, offset, limit) -> {total, items:[Item]}
  Item = {id:int, type, name, logo:string|"", fav:bool, progress:0..1 (0 = nada)}
  live tem ainda num:int (número do canal). series: Item é a série, com episodes:int
  sports tem ainda home, away, time ("16:00"|""), info (canal/campeonato); home/away "" se o nome não for um confronto
- getSeries(id) -> {id,name,logo,fav,seasons:[{season:int, episodes:[{id,name,ep:int,progress}]}]}
- search(texto, limite) -> [Item] (canais, filmes e séries misturados, sem repetir série)
- play(type, id, catId) void: abre o player. Para episódio: play("episode", idEpisodio, "")
- toggleFav(type, id) -> boolean (novo estado)
- showKeyboard() void: abre o teclado para o campo focado.  exit() void: fecha o app.
Eventos: nativo chama window.ptvEvent(nome, objeto):
  "progress" {count}  "ready" State  "error" {message}  "resume" {} (voltou do player: atualizar progresso/recentes)
Teclas: nativo chama window.ptvKey(k): "up" "down" "left" "right" "ok" "hold"(OK longo = favoritar) "back" "menu"
  No navegador (sem window.PTV) `js/mock.js` cria window.PTV com dados fictícios e liga teclado -> ptvKey.
SEGURANÇA: nomes e logos vêm da lista. Nunca innerHTML com dado da lista; só textContent e img.src http(s).
Listas chegam a 100 mil itens: paginar (getItems) e virtualizar; nunca ter mais de ~150 cartões no DOM.
