"""標準入力のGemini APIキーが使えるか、使い捨てトークンを1つ作って確かめる(料金はかからない)。"""
import json, os, sys, urllib.error, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from index import URL
key = sys.stdin.read().strip()
if not key or not key.isascii():
    sys.exit("キーが空か、正しくない文字が入っています。")
try:
    urllib.request.urlopen(urllib.request.Request(os.environ.get("TOKEN_URL", URL), b'{"uses":1}',
        {"content-type": "application/json", "x-goog-api-key": key}), timeout=15).read()
    print("キーを確認できました。")
except urllib.error.HTTPError as e:
    try: why = json.load(e)["error"]["message"]
    except Exception: why = ""
    sys.exit(f"このキーは使えませんでした({e.code}): {why}")
