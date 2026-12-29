"""合言葉を確かめ、Gemini Live用の使い捨てトークンを返す。APIキーはこの外に出ない。"""
import base64, datetime, hmac, json, os, time, urllib.error, urllib.request

VOICES = ("Sulafat", "Vindemiatrix", "Achernar", "Aoede", "Callirrhoe", "Fola")
URL = "https://generativelanguage.googleapis.com/v1beta/auth_tokens"
_cache = {}


def params():
    if _cache.get("t", 0) < time.time() - 300:
        import boto3
        p = os.environ["PREFIX"]
        names = [f"{p}/gemini-api-key", f"{p}/passphrase", f"{p}/persona"]
        r = boto3.client("ssm").get_parameters(Names=names, WithDecryption=True)
        _cache.update({x["Name"].rsplit("/", 1)[1]: x["Value"] for x in r["Parameters"]}, t=time.time())
    return _cache


def reply(code, **body):
    return {"statusCode": code, "body": json.dumps(body),
            "headers": {"content-type": "application/json", "cache-control": "no-store"}}


def handler(event, _ctx=None):
    if event["requestContext"]["http"]["method"] != "POST":
        return reply(405, error="method")
    try:
        raw = event.get("body") or "{}"
        q = json.loads(base64.b64decode(raw) if event.get("isBase64Encoded") else raw)
        word, voice, handle = str(q.get("pass", "")), q.get("voice"), q.get("handle")
    except (ValueError, AttributeError):
        return reply(400, error="request")
    p = params()
    if not hmac.compare_digest(word.encode(), p["passphrase"].encode()):
        return reply(401, error="passphrase")
    setup = {
        "model": "models/" + os.environ.get("MODEL", "gemini-4-live"),
        "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {
            "prebuiltVoiceConfig": {"voiceName": voice if voice in VOICES else VOICES[0]}}}},
        "systemInstruction": {"parts": [{"text": p["persona"]}]},
        "realtimeInputConfig": {"automaticActivityDetection": {
            "silenceDurationMs": int(os.environ.get("SILENCE_MS", "500"))}},
        "inputAudioTranscription": {}, "outputAudioTranscription": {},
        "contextWindowCompression": {"slidingWindow": {}},
        "sessionResumption": {"handle": handle} if isinstance(handle, str) and handle else {},
    }
    now = datetime.datetime.now(datetime.timezone.utc)
    at = lambda m: (now + datetime.timedelta(minutes=m)).strftime("%Y-%m-%dT%H:%M:%SZ")
    body = {"uses": 1, "expireTime": at(30), "newSessionExpireTime": at(1), "bidiGenerateContentSetup": setup}
    req = urllib.request.Request(os.environ.get("TOKEN_URL", URL), json.dumps(body).encode(),
        {"content-type": "application/json", "x-goog-api-key": p["gemini-api-key"]})
    try:
        with urllib.request.urlopen(req, timeout=8) as r:
            return reply(200, token=json.load(r)["name"], model=setup["model"])
    except urllib.error.HTTPError as e:
        print("gemini", e.code, e.read()[:500])
        return reply(429 if e.code == 429 else 502, error="gemini", status=e.code)
    except (OSError, KeyError, ValueError) as e:
        print("gemini", type(e).__name__)
        return reply(502, error="gemini")
