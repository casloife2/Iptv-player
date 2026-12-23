# Só teclas de controle remoto (e o texto que a pessoa digitaria no teclado da tela).
q() { echo "PASSO $1 $(python3 testes/cdp.py "document.activeElement.tagName+' '+(document.activeElement.value||'')+' | '+(document.querySelector('.on')||{}).textContent" 2>&1 | tail -1)"; }
foto 01_entrada
k $D $OK; sleep 2; foto 02_teclado; adb shell input text "$H/l.m3u"; sleep 1; q digitado
k 66; sleep 1; foto 03_depois_enter; k $D $OK; sleep 7; foto 04_canais; q canais
k $OK; sleep 1; k $OK; sleep 8; foto 05_canal_tocando
k $U; sleep 9; foto 06_canal_seguinte
k $L; sleep 1; foto 07_lista_no_player
k $B; sleep 1; k $B; sleep 2; foto 08_voltou; q voltou
k 82 $R $R $R; sleep 1; foto 09_esportes; k $D $D; sleep 1; foto 10_esportes_jogo; k $OK; sleep 7; foto 11_jogo_tocando
sleep 5; k $B; sleep 2; k 82 $L $L; sleep 1; k $D; k $OK; sleep 1; k $OK; sleep 7; foto 12_filme; q filme
k $R $R; sleep 3; foto 13_filme_avancado
echo "RESUMO $(adb shell dumpsys activity activities | grep -m1 -i resumedactivity)"
