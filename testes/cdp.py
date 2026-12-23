# avalia uma expressão dentro da interface do app: cdp.py "document.title"
import json, subprocess, sys, urllib.request, websocket
pid = subprocess.check_output(["adb", "shell", "pidof", "br.com.ptv.player"]).split()[0].decode()
subprocess.check_call(["adb", "forward", "tcp:9333", "localabstract:webview_devtools_remote_" + pid], stdout=subprocess.DEVNULL)
p = json.load(urllib.request.urlopen("http://127.0.0.1:9333/json", timeout=10))[0]
w = websocket.create_connection(p["webSocketDebuggerUrl"], timeout=10, suppress_origin=True)
w.send(json.dumps({"id": 1, "method": "Runtime.evaluate", "params": {"expression": sys.argv[1], "returnByValue": True}}))
while True:
    m = json.loads(w.recv())
    if m.get("id") == 1: print("CDP", json.dumps(m["result"].get("result", m).get("value"), ensure_ascii=False)); break
