#!/bin/bash
# Abre o app no emulador, carrega uma lista de teste só com o controle remoto e toca um canal e um filme.
set -u
mkdir -p telas srv; P=br.com.ptv.player
ffmpeg -v error -y -f lavfi -i testsrc2=s=640x360:r=25 -f lavfi -i sine=440 -t 120 -c:v libx264 -preset ultrafast -pix_fmt yuv420p -c:a aac srv/v.mp4
ffmpeg -v error -y -i srv/v.mp4 -c copy -bsf:v h264_mp4toannexb -f mpegts srv/1
cp srv/1 srv/2; H=http://10.0.2.2:8000
{ echo '#EXTM3U'
  echo '#EXTINF:-1 group-title="Canais | Abertos",Canal Teste 1'; echo $H/1
  echo '#EXTINF:-1 group-title="Canais | Abertos",Canal Teste 2'; echo $H/2
  echo '#EXTINF:-1 group-title="JOGOS DO DIA",16:00 - Aurora x Ventania | Canal Arena'; echo $H/1
  echo '#EXTINF:-1 group-title="Filmes",Filme de Teste'; echo $H/v.mp4
  for e in 01 02; do echo "#EXTINF:-1 group-title=\"Series\",Vale do Teste S01E$e"; echo "$H/v.mp4?e=$e"; done; } > srv/l.m3u
(cd srv && python3 -m http.server 8000 >../http.log 2>&1 &)
k() { for x in "$@"; do adb shell input keyevent $x; sleep 0.7; done; }
foto() { adb exec-out screencap -p > telas/$1.png; convert telas/$1.png -resize 640x -quality 45 telas/$1.jpg; echo "FOTO $1 $(base64 -w0 telas/$1.jpg)"; }
U=19 D=20 L=21 R=22 OK=23 B=4
adb logcat -c; adb install -r app/build/outputs/apk/release/app-release.apk
adb shell settings put secure show_ime_with_hard_keyboard 0
adb shell am start -W -n $P/.MainActivity; sleep 12
source testes/roteiro.sh
echo "== servidor"; cat http.log
echo "== erros"; adb logcat -d | grep -E "FATAL|AndroidRuntime|$P.*(ANR|died)|chromium.*(ERROR|Uncaught)|ExoPlayerImplInternal|Playback error" | head -40
adb shell pidof $P >/dev/null && echo "APP VIVO" || { echo "APP CAIU"; exit 1; }
! adb logcat -d | grep -q "FATAL EXCEPTION"
