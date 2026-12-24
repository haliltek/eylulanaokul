#!/usr/bin/env python3
"""Anaokulu yayin aracisi.

Sunucuda (host) calisan kucuk bir HTTP servisidir. Yonetim paneli (Docker konteyneri) gizli anahtarla
/deploy, /rollback ve /status uclarini cagirir. Yalnizca ozel ag adreslerinden (Docker) gelen ve dogru
anahtari tasiyan istekleri kabul eder; yalnizca bin/deploy-run.sh betigini calistirir.
"""
import hmac, ipaddress, json, os, re, shutil, subprocess, tempfile, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

APP_DIR = "/opt/anaokulu"
STATE_DIR = "/var/lib/anaokulu-agent"
STATE_FILE = os.path.join(STATE_DIR, "state.json")
LOG_FILE = os.path.join(STATE_DIR, "last.log")
PORT = int(os.environ.get("AGENT_PORT", "8790"))
REF_RE = re.compile(r"^[A-Za-z0-9._/-]{1,100}$")
LOCK = threading.Lock()


def read_token():
    tok = os.environ.get("DEPLOY_AGENT_TOKEN", "")
    if tok:
        return tok
    try:
        for line in open(os.path.join(APP_DIR, ".env"), encoding="utf-8"):
            if line.startswith("DEPLOY_AGENT_TOKEN="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    except OSError:
        pass
    return ""


TOKEN = read_token()


def allowed_ip(ip):
    try:
        a = ipaddress.ip_address(ip)
        return a.is_loopback or a.is_private
    except ValueError:
        return False


def load_state():
    try:
        return json.load(open(STATE_FILE, encoding="utf-8"))
    except Exception:
        return {"running": False}


def save_state(st):
    os.makedirs(STATE_DIR, exist_ok=True)
    tmp = STATE_FILE + ".tmp"
    json.dump(st, open(tmp, "w", encoding="utf-8"))
    os.replace(tmp, STATE_FILE)


def tail_log(n=6000):
    try:
        with open(LOG_FILE, "rb") as f:
            f.seek(0, os.SEEK_END)
            size = f.tell()
            f.seek(max(0, size - n))
            return f.read().decode("utf-8", "replace")
    except OSError:
        return ""


def run_job(mode, ref):
    os.makedirs(STATE_DIR, exist_ok=True)
    # Betik, dal degisimi sirasinda bozulmasin diye gecici bir kopyadan calistirilir
    tmp = tempfile.NamedTemporaryFile(prefix="deploy-run-", suffix=".sh", dir=STATE_DIR, delete=False)
    tmp.close()
    shutil.copyfile(os.path.join(APP_DIR, "bin", "deploy-run.sh"), tmp.name)
    os.chmod(tmp.name, 0o700)
    st = {"running": True, "mode": mode, "ref": ref, "startedAt": time.time(), "exitCode": None}
    save_state(st)
    with open(LOG_FILE, "wb") as log:
        args = ["bash", tmp.name, mode] + ([ref] if ref else [])
        code = subprocess.call(args, stdout=log, stderr=subprocess.STDOUT, cwd=APP_DIR)
    os.unlink(tmp.name)
    st.update({"running": False, "exitCode": code, "finishedAt": time.time()})
    save_state(st)


class H(BaseHTTPRequestHandler):
    server_version = "anaokulu-agent"

    def log_message(self, *a):
        pass

    def _send(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _auth(self):
        if not allowed_ip(self.client_address[0]):
            self._send(403, {"error": "forbidden"}); return False
        got = self.headers.get("Authorization", "")
        want = "Bearer " + TOKEN
        if not TOKEN or not hmac.compare_digest(got.encode(), want.encode()):
            self._send(401, {"error": "yetkisiz"}); return False
        return True

    def do_GET(self):
        if not self._auth():
            return
        if self.path == "/status":
            st = load_state()
            st["log"] = tail_log()
            self._send(200, st)
        else:
            self._send(404, {"error": "yok"})

    def do_POST(self):
        if not self._auth():
            return
        n = int(self.headers.get("Content-Length") or 0)
        try:
            body = json.loads(self.rfile.read(n) or b"{}") if n else {}
        except ValueError:
            return self._send(400, {"error": "gecersiz istek"})
        if self.path not in ("/deploy", "/rollback"):
            return self._send(404, {"error": "yok"})
        ref = ""
        if self.path == "/deploy":
            ref = str(body.get("ref", ""))
            if not REF_RE.match(ref) or ref.startswith("-") or ".." in ref:
                return self._send(400, {"error": "gecersiz dal adi"})
        if not LOCK.acquire(blocking=False):
            return self._send(409, {"error": "baska bir islem calisiyor"})
        if load_state().get("running") and time.time() - load_state().get("startedAt", 0) < 3600:
            LOCK.release()
            return self._send(409, {"error": "baska bir islem calisiyor"})

        def go():
            try:
                run_job("deploy" if self.path == "/deploy" else "rollback", ref)
            finally:
                LOCK.release()

        threading.Thread(target=go, daemon=True).start()
        self._send(202, {"started": True})


if __name__ == "__main__":
    if not TOKEN:
        raise SystemExit("DEPLOY_AGENT_TOKEN tanimli degil (/opt/anaokulu/.env)")
    # Ajan yeniden basladiginda yarim kalan bir isi 'bitmis' say
    st = load_state()
    if st.get("running"):
        st.update({"running": False, "exitCode": 130})
        save_state(st)
    ThreadingHTTPServer(("0.0.0.0", PORT), H).serve_forever()
