# PTV Player
Player de listas M3U para TV Box, Android TV e celular (na horizontal).

**Baixar:** https://github.com/casloife2/Iptv-player/releases/latest/download/PTVPlayer.apk

- Cada envio para `main` compila o APK e testa o app em emuladores de TV e celular (aba Actions).
- Para publicar uma versão nova: Actions > Gerar APK > Run workflow, ou `[publicar]` na mensagem do commit.
- O APK usa a chave de teste `testes/debug.keystore`, que é pública. Antes de distribuir a clientes, crie uma chave própria
  e cadastre os segredos `PTV_KEYSTORE_BASE64`, `PTV_SENHA` e `PTV_ALIAS`. Ao trocar de chave, é preciso reinstalar o app.
- Regras entre interface e Android: `CONTRATO.md`.
