"""AWSに載せる前に手元のPCで試す: python local.py → http://localhost:8000 をChromeで開く"""
import getpass, http.server, os, sys, time
ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ROOT, "server"))
import index

class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}
    def __init__(self, *a): super().__init__(*a, directory=os.path.join(ROOT, "web"))
    def end_headers(self): self.send_header("cache-control", "no-store"); super().end_headers()
    def do_POST(self):
        body = self.rfile.read(min(int(self.headers.get("content-length") or 0), 100000)).decode()
        r = index.handler({"requestContext": {"http": {"method": "POST"}}, "body": body}) if self.path == "/api/token" else index.reply(404)
        self.send_response(r["statusCode"])
        for k, v in r["headers"].items(): self.send_header(k, v)
        self.end_headers(); self.wfile.write(r["body"].encode())
    def log_message(self, *a): pass

if __name__ == "__main__":
    key = os.environ.get("GEMINI_API_KEY") or getpass.getpass("GeminiのAPIキーを貼り付けてEnter(画面には出ません): ")
    persona = open(os.path.join(ROOT, "server", "persona.txt"), encoding="utf-8").read()
    index._cache.update({"gemini-api-key": key.strip(), "passphrase": "local", "persona": persona, "t": time.time() + 1e9})
    port = int(os.environ.get("PORT", 8000))
    print(f"Chromeで開いてください: http://localhost:{port}/#k=local  (終わるときは Ctrl+C)")
    http.server.ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()
