# Só teclas de controle remoto (e o texto que a pessoa digitaria no teclado da tela).
foto 01_entrada
k $D $OK; sleep 2; adb shell input text "$H/l.m3u"; sleep 1; foto 02_digitado
k 66; sleep 2; k $B; sleep 1; foto 03_depois_enter
k $D $D $OK; sleep 6; foto 04_canais
k $OK; sleep 1; k $OK; sleep 7; foto 05_canal_tocando
k $U; sleep 6; foto 06_canal_seguinte
sleep 6; k $L; sleep 1; foto 07_lista_no_player
k $B; k $B; sleep 1; adb shell dumpsys activity activities | grep -m1 -i resumed; foto 08_voltou
