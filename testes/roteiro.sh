q() { echo "PASSO $1"; python3 testes/cdp.py "(function(){var e=document.activeElement;return [navigator.userAgent.replace(/.*Chrome/,'Chrome'),innerWidth,innerHeight,devicePixelRatio,e&&e.tagName,e&&e.value,document.hasFocus(),window.LOG].join(' ; ')})()"; adb shell dumpsys activity top | grep -i "webview{" | tail -1; adb shell dumpsys input_method | grep -E "mInputShown|mServedView=" ; }
python3 testes/cdp.py "window.LOG=[];['keydown','input','focusin','focusout'].forEach(function(n){document.addEventListener(n,function(e){LOG.push(n+':'+(e.key||'')+':'+e.target.tagName)},true)});1"
q inicio; k $D; q baixo; k $OK; sleep 2; q ok
adb shell input text abc; sleep 1; q texto_abc
adb shell input text "http://10.0.2.2:8000/l.m3u"; sleep 1; q texto_url; foto 02_digitado
k 66; sleep 1; q enter; foto 03_enter
