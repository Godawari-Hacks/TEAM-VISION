"""ScamShield local server: serves the site, checks videos for signs of AI and answers chat questions.

Start it with:  python server.py
Then open:      http://127.0.0.1:5500/

The pages are a Next.js (React) site in the "web" folder. After changing them, build them again
with "npm run build" in that folder. This server sends the finished files from web/out.

Videos are checked for free on this computer (see detector.py). If you add a Resemble AI key to
the .env file, that paid service is used instead.

The chat answers from a fixed list for free. If you add an Anthropic key to .env, Claude answers any
question instead (paid, see chatbot.py). Accounts and requests are kept in Supabase once its address and
key are in .env, and in a file on this computer until then (see storage.py). Keys are never sent to the browser.
"""

import base64
import hashlib
import json
import os
import re
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import uuid
from datetime import date
from http.cookies import CookieError, SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote

import accounts
import cases
import detector  # Also makes the packages in .venv available.
import chatbot
from storage import StorageError, database, setting

COOKIE = "scamshield_session"

ROOT = Path(__file__).resolve().parent
SITE = (ROOT / "web" / "out").resolve()  # Only files in here can be opened, so .env and the scripts stay private.
PORT = int(os.environ.get("PORT", 5500))
PUBLIC_HOST = os.environ.get("PUBLIC_HOST", "").lower()  # The address on the internet, set by online.py.

# Each Resemble check costs money, so these limits protect your balance.
MAX_SECONDS = 15
MAX_CHECKS_PER_DAY = 10
MAX_BYTES = 50 * 1024 * 1024
MAX_IMAGE_BYTES = 15 * 1024 * 1024

# Checking a file is heavy work, so each visitor gets a fair share, and only a few files are held at once.
CHECKS_PER_VISITOR = 30  # In 15 minutes.
MAX_WAITING = 3
visitor_checks = accounts.Attempts(CHECKS_PER_VISITOR, 15 * 60)
visitor_questions = accounts.Attempts(30, 15 * 60)
waiting = threading.BoundedSemaphore(MAX_WAITING)

# Each AI chat answer costs a cent or two, so this limits what one day can cost.
MAX_QUESTIONS_PER_DAY = 100
MAX_CHAT_BYTES = 200 * 1024

POLL_EVERY = 3
GIVE_UP_AFTER = 300

# Only these file types are ever served. Next.js keeps the data for moving between pages in .txt files.
PUBLIC_TYPES = {".html", ".txt", ".css", ".js", ".svg", ".webp", ".jpg", ".png", ".woff2", ".gz"}
VIDEO_TYPES = {".mp4", ".mov", ".webm", ".mkv", ".avi", ".3gp"}

# What a page may load: only our own files. A script that someone sneaks into a page does not run.
# The page may be shown inside VS Code's preview, but not inside another website.
PAGE_RULES = (
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'{scripts}; worker-src 'self' blob:; "
    "img-src 'self' blob: data:; connect-src 'self' data:; object-src 'none'; base-uri 'none'; "
    "form-action 'self'; frame-ancestors 'self' vscode-webview: vscode-file:"
)
INLINE_SCRIPT = re.compile(rb"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", re.S)


def page_rules(page):
    """The rules for one page. Its own inline scripts are allowed by their fingerprint."""
    inline = INLINE_SCRIPT.findall(page.read_bytes().replace(b"\r\n", b"\n"))
    prints = (base64.b64encode(hashlib.sha256(text).digest()).decode() for text in inline)
    return PAGE_RULES.format(scripts="".join(f" 'sha256-{value}'" for value in prints))


def api_key(name="RESEMBLE_API_KEY"):
    return setting(name)


def chat_key():
    return api_key("ANTHROPIC_API_KEY") if chatbot.ready() else ""


API_URL = os.environ.get("RESEMBLE_API_URL", "https://app.resemble.ai/api/v2/detect")


class CheckError(Exception):
    """A problem with a message that is safe to show to visitors."""

    def __init__(self, message, status=502):
        super().__init__(message)
        self.status = status


UNAVAILABLE = "The video checker is not available right now. Please try again later."


# ---------- Daily limits ----------


class DailyLimit:
    def __init__(self, most, message):
        self.most, self.message = most, message
        self.day, self.count = None, 0
        self.lock = threading.Lock()

    def use_one(self):
        with self.lock:
            if self.day != date.today():
                self.day, self.count = date.today(), 0
            if self.count >= self.most:
                raise CheckError(self.message, 429)
            self.count += 1


paid_checks = DailyLimit(
    MAX_CHECKS_PER_DAY, "Today's limit for video checks has been reached. Please try again tomorrow."
)
chat_questions = DailyLimit(MAX_QUESTIONS_PER_DAY, "The AI assistant has reached its limit for today.")


# ---------- Detection service (Resemble AI Detect) ----------


def call_service(method, url, key, body=None, content_type=None):
    headers = {"Authorization": f"Bearer {key}", "Accept": "application/json"}
    if content_type:
        headers["Content-Type"] = content_type
    request = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        reasons = {
            401: "the key in .env was not accepted",
            402: "the Resemble account has no credit left",
            403: "the Resemble account has no access to Detect",
        }
        print(f"[video check] error {error.code}: {reasons.get(error.code, error.reason)}", file=sys.stderr)
        if error.code == 400:
            raise CheckError("This video could not be read. Try a different file.", 422) from error
        raise CheckError(UNAVAILABLE) from error
    except (urllib.error.URLError, TimeoutError, ValueError) as error:
        print(f"[video check] no usable answer: {error}", file=sys.stderr)
        raise CheckError(UNAVAILABLE) from error


def to_percent(score, label):
    """Turn a 0 to 1 score into a percentage, and refuse one that contradicts its own label."""
    try:
        value = float(score)
    except (TypeError, ValueError):
        return None
    label = str(label or "").lower()
    disagrees = (label == "fake" and value < 0.5) or (label == "real" and value >= 0.5)
    if not 0 <= value <= 1 or disagrees:
        print(f"[video check] unexpected score {score!r} for label {label!r}", file=sys.stderr)
        raise CheckError("The detector gave an unclear answer, so no percentage is shown.")
    # No detector is ever fully certain, so never show 0% or 100%.
    return min(99, max(1, round(value * 100)))


def read_scores(item):
    video = item.get("video_metrics") or {}
    voice = item.get("metrics") or {}
    scores = {
        "video": to_percent(video.get("score"), video.get("label")),
        "voice": to_percent(voice.get("aggregated_score"), voice.get("label")),
    }
    known = [score for score in scores.values() if score is not None]
    if not known:
        raise CheckError("No face or voice could be checked in this video.", 422)
    return {"risk": max(known), **scores, "high": 50, "caution": 20}


def check_video(data, extension, key):
    # The visitor's own file name is not passed on.
    boundary = uuid.uuid4().hex
    fields = {"modality": "all", "max_video_secs": str(MAX_SECONDS)}
    parts = [
        f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode()
        for name, value in fields.items()
    ]
    parts.append(
        f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="video{extension}"\r\n'
        "Content-Type: application/octet-stream\r\n\r\n".encode()
    )
    body = b"".join([*parts, data, f"\r\n--{boundary}--\r\n".encode()])

    item = call_service("POST", API_URL, key, body, f"multipart/form-data; boundary={boundary}").get("item") or {}
    check_id = str(item.get("uuid") or "")
    if not re.fullmatch(r"[\w-]+", check_id):
        raise CheckError(UNAVAILABLE)

    deadline = time.monotonic() + GIVE_UP_AFTER
    try:
        while item.get("status") not in ("completed", "failed"):
            if time.monotonic() > deadline:
                raise CheckError("The check took too long. Try a shorter video.", 504)
            time.sleep(POLL_EVERY)
            item = call_service("GET", f"{API_URL}/{check_id}", key).get("item") or {}
        if item["status"] == "failed":
            raise CheckError("This video could not be checked. Try a different file.", 422)
        return read_scores(item)
    finally:
        # Ask the service to remove the check from the account once we have the answer.
        try:
            call_service("DELETE", f"{API_URL}/{check_id}", key)
        except CheckError:
            pass


# ---------- Free check on this computer ----------

_one_at_a_time = threading.Lock()


def check_here(data, look, problem):
    # One file at a time, so several visitors cannot use up the memory.
    if not _one_at_a_time.acquire(timeout=GIVE_UP_AFTER):
        raise CheckError("The checker is busy. Please try again in a few minutes.", 503)
    path = None
    try:
        with tempfile.NamedTemporaryFile(prefix="scamshield-", delete=False) as file:
            path = file.name
            file.write(data)
        return look(path)
    except detector.Refused as error:
        raise CheckError(str(error), 413) from error
    except Exception as error:  # A broken file can fail in many ways; the server must keep running.
        print(f"[file check] {type(error).__name__}: {error}", file=sys.stderr)
        if isinstance(error, MemoryError) or "bad allocation" in str(error):
            raise CheckError("Not enough free memory for the AI check. Close other programs on this computer, then try again.", 503) from error
        raise CheckError(problem, 422) from error
    finally:
        if path:
            Path(path).unlink(missing_ok=True)
        _one_at_a_time.release()


def check_video_here(data, kind):
    scores = check_here(
        data,
        lambda path: {**detector.video_scores(path, kind), "voice": detector.voice_score(path, kind)},
        "This video could not be checked. Try a different file.",
    )
    if scores["middle"] is None:
        raise CheckError("No picture could be read from this file. Try a different video.", 422)
    # No detector is ever fully certain, so never show 0% or 100%.
    percent = {name: None if s is None else min(99, max(1, round(s * 100))) for name, s in scores.items()}
    return {
        "risk": max(p for p in (percent["middle"], percent["voice"]) if p is not None),
        "video": percent["middle"],
        "voice": percent["voice"],
        "parts": {name: percent[name] for name in ("start", "end") if percent[name] is not None},
        "high": detector.ALARM_PERCENT,
        "caution": detector.CAUTION_PERCENT,
    }


def check_image_here(data, kind):
    problem = "This picture could not be checked for AI. Try a different file."
    score = check_here(data, lambda path: detector.picture_score(path, kind), problem)
    if score is None:
        raise CheckError(problem, 422)
    return {
        "risk": min(99, max(1, round(score * 100))),
        "high": detector.ALARM_PERCENT,
        "caution": detector.CAUTION_PERCENT,
    }


def image_kind(data):
    """The kind of picture by its first bytes, whatever its name says. None when it is something else."""
    if data[:3] == b"\xff\xd8\xff":
        return "jpeg_pipe"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png_pipe"
    return "webp_pipe" if data[:4] == b"RIFF" and data[8:12] == b"WEBP" else None


def engine():
    if api_key():
        return "resemble"
    return "local" if detector.ready() else None


def video_kind(data):
    """The kind of video by its first bytes, whatever its name says. None when it is something else."""
    if data[4:8] in (b"ftyp", b"moov", b"mdat", b"wide", b"free", b"skip"):
        return "mov"
    if data[:4] == b"\x1a\x45\xdf\xa3":
        return "matroska"
    return "avi" if data[:4] == b"RIFF" and data[8:11] == b"AVI" else None


# ---------- Web server ----------


class Handler(SimpleHTTPRequestHandler):
    server_version, sys_version = "ScamShield", ""  # Does not tell attackers which software runs here.
    timeout = 60  # Seconds without a byte before a stuck connection is closed.
    page = None  # The .html file being sent, if any.
    fixed = False  # True for files that never change: a new build gives them new names.
    new_cookie = None  # Set to log the visitor in, or to "" to log them out.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".webp": "image/webp",
        ".woff2": "font/woff2",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(SITE), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "public, max-age=31536000, immutable" if self.fixed else "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "same-origin")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        if self.page:
            self.send_header("Content-Security-Policy", page_rules(self.page))
        super().end_headers()

    def send_json(self, status, payload):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        if self.new_cookie is not None:
            age = accounts.STAY_LOGGED_IN if self.new_cookie else 0
            # HttpOnly: scripts cannot read it. Secure: it is only ever sent over https.
            secure = "; Secure" if self.is_public() else ""
            self.send_header(
                "Set-Cookie", f"{COOKIE}={self.new_cookie}; Path=/; Max-Age={age}; HttpOnly; SameSite=Lax{secure}"
            )
        self.end_headers()
        self.wfile.write(body)

    def send_head(self):
        target = Path(self.translate_path(self.path)).resolve()
        self.page, self.fixed = None, False
        if target == SITE and self.path.split("?")[0] == "/":
            self.page = SITE / "index.html"
            return super().send_head()
        if target == SITE or not target.is_relative_to(SITE) or any(part.startswith(".") for part in target.relative_to(SITE).parts):
            self.send_error(404)
            return None

        # Pages have no ending: /about sends about.html, and the old address /help.html moves to /help.
        address = "/" + quote(target.relative_to(SITE).with_suffix("").as_posix())
        page = target.with_suffix(".html")
        if target.suffix.lower() in ("", ".html") and page.is_file():
            if self.path.split("?")[0].split("#")[0] != address:
                self.send_response(301)
                self.send_header("Location", "/" if address == "/index" else address)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return None
            self.page = page
            self.path = address + ".html"
            return super().send_head()

        # Next.js asks for "__next.a.b.txt" but saves it as "__next.a/b.txt".
        if target.name.startswith("__next.") and target.suffix == ".txt" and not target.exists():
            target = target.parent / f"__next.{target.stem[7:].replace('.', '/')}.txt"
            self.path = "/" + quote(target.relative_to(SITE).as_posix())

        if not target.is_file() or target.suffix.lower() not in PUBLIC_TYPES:
            self.send_error(404)
            return None
        self.fixed = target.is_relative_to(SITE / "_next" / "static")
        return super().send_head()

    def no_database(self, error):
        print(f"[database] {error}", file=sys.stderr)
        self.send_json(503, {"error": "Accounts and requests are not available right now. Please try again later."})

    def do_GET(self):
        try:
            self.handle_get()
        except StorageError as error:
            self.no_database(error)

    def is_public(self):
        """True when the visitor came over the internet, through the tunnel that online.py opens."""
        return bool(PUBLIC_HOST) and (self.headers.get("Host") or "").lower() == PUBLIC_HOST

    def visitor(self):
        """The visitor's own address. Through the tunnel everyone seems to be this computer, so Cloudflare tells it."""
        return (self.is_public() and self.headers.get("CF-Connecting-IP")) or self.client_address[0]

    def is_ours(self):
        """True when the request comes from our own pages and not from another website."""
        hosts = (f"127.0.0.1:{PORT}", f"localhost:{PORT}")
        origins = [f"https://{PUBLIC_HOST}"] if self.is_public() else [f"http://{host}" for host in hosts]
        origin = self.headers.get("Origin")
        return (
            (self.is_public() or self.headers.get("Host") in hosts)
            and origin in (None, *origins)
            and self.headers.get("Sec-Fetch-Site") in (None, "same-origin", "none")
        )

    def handle_get(self):
        self.page, self.fixed = None, False
        if self.path.startswith("/api/") and not self.is_ours():
            self.send_json(403, {"error": "Not allowed."})
        elif self.path == "/api/status":
            self.send_json(200, {"engine": engine(), "seconds": MAX_SECONDS, "chat": bool(chat_key()), "images": detector.ready()})
        elif self.path == "/api/me":
            self.send_json(200, {"user": accounts.who_is(self.session())})
        elif self.path == "/api/cases":
            self.send_json(200, cases.saved(self.session()))
        else:
            super().do_GET()

    def do_POST(self):
        try:
            self.send_json(200, self.handle_post())
        except CheckError as error:
            self.send_json(error.status, {"error": str(error)})
        except accounts.AccountError as error:
            self.send_json(error.status, {"error": str(error), "field": error.field})
        except StorageError as error:
            self.no_database(error)
        except ConnectionError:
            pass  # The visitor closed the page.

    def handle_post(self):
        actions = {
            "/api/check-video": self.handle_video,
            "/api/check-image": self.handle_image,
            "/api/chat": self.handle_chat,
            "/api/signup": lambda: self.handle_account(accounts.sign_up),
            "/api/login": lambda: self.handle_account(accounts.log_in),
            "/api/logout": self.handle_logout,
            "/api/case": lambda: cases.add(self.read_json(16 * 1024), self.visitor()),
            "/api/mentor": lambda: cases.book(self.read_json(16 * 1024), self.visitor()),
            "/api/mentor-paid": lambda: cases.paid(self.read_json(4096), self.visitor()),
            "/api/case-change": lambda: cases.change(self.read_json(4096), self.session()),
        }
        if self.path not in actions:
            raise CheckError("Not found.", 404)
        # Other websites must not be able to spend your credit through a visitor's browser.
        # Each action also needs a header that browsers only let a page send to its own server.
        self.page, self.fixed = None, False
        if not self.is_ours():
            raise CheckError("Not allowed.", 403)
        return actions[self.path]()

    def read_body(self, most, too_big):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if not 0 < length <= most:
            raise CheckError(too_big, 413)
        data = self.rfile.read(length)
        if len(data) != length:
            raise CheckError("The upload was cut off. Please try again.", 400)
        return data

    def read_json(self, most):
        if self.headers.get("Content-Type") != "application/json":
            raise CheckError("Not allowed.", 415)
        try:
            return json.loads(self.read_body(most, "That message is too long."))
        except ValueError as error:
            raise CheckError("That message could not be read.", 400) from error

    def session(self):
        try:
            found = SimpleCookie(self.headers.get("Cookie", "")).get(COOKIE)
        except CookieError:
            return ""
        return found.value if found else ""

    def handle_account(self, action):
        user, token = action(self.read_json(4096), self.visitor())
        accounts.log_out(self.session())
        self.new_cookie = token
        return {"user": user}

    def handle_logout(self):
        self.read_json(4096)
        accounts.log_out(self.session())
        self.new_cookie = ""
        return {"user": None}

    def handle_chat(self):
        key = chat_key()
        if not key:
            raise CheckError("The AI assistant is not switched on.", 503)
        body = self.read_json(MAX_CHAT_BYTES)
        try:
            messages = chatbot.clean_history(body.get("messages") if isinstance(body, dict) else None)
            visitor_questions.use_one(self.visitor())
            chat_questions.use_one()
            return {"answer": chatbot.ask(messages, key)}
        except ValueError as error:
            raise CheckError("That message could not be read.", 400) from error
        except chatbot.ChatError as error:
            raise CheckError(str(error)) from error

    def skip_body(self, most):
        """Read and drop an upload we refuse. Browsers show our answer only after they have sent it all."""
        try:
            left = min(int(self.headers.get("Content-Length") or 0), most)
        except ValueError:
            return
        while left > 0 and (part := self.rfile.read(min(left, 65536))):
            left -= len(part)

    def check_upload(self, most, too_big, check):
        """Read one upload and check it, unless this visitor or everyone together already sent too much."""
        try:
            visitor_checks.use_one(self.visitor())
        except accounts.AccountError:
            self.skip_body(most)
            raise CheckError("You have checked many files. Please wait 15 minutes and try again.", 429) from None
        if not waiting.acquire(blocking=False):
            self.skip_body(most)
            raise CheckError("The checker is busy. Please try again in a minute.", 503)
        try:
            return check(self.read_body(most, too_big))
        finally:
            waiting.release()

    def handle_image(self):
        # Browsers do not let other websites send this type without asking first.
        if not (self.headers.get("Content-Type") or "").startswith("image/"):
            raise CheckError("Not allowed.", 415)
        if not detector.ready():
            raise CheckError("The AI check for photos is not switched on.", 503)

        def check(data):
            kind = image_kind(data)
            if not kind:
                raise CheckError("Choose a JPG, PNG or WEBP picture.", 415)
            return check_image_here(data, kind)

        return self.check_upload(MAX_IMAGE_BYTES, "Choose a picture smaller than 15 MB.", check)

    def handle_video(self):
        extension = (self.headers.get("X-Video-Type") or "").lower()
        if extension not in VIDEO_TYPES:
            raise CheckError("Choose an MP4, MOV, WEBM, MKV, AVI or 3GP video.", 415)
        chosen = engine()
        if not chosen:
            raise CheckError("Video checking is not switched on yet.", 503)

        def check(data):
            kind = video_kind(data)
            if not kind:
                raise CheckError("That file is not a video we can read.", 415)
            if chosen == "local":
                return check_video_here(data, kind)
            paid_checks.use_one()
            return check_video(data, extension, api_key())

        return self.check_upload(MAX_BYTES, "Choose a video smaller than 50 MB.", check)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    # On Windows, address reuse would let two servers share one port.
    allow_reuse_address = os.name != "nt"


if __name__ == "__main__":
    if not (SITE / "index.html").is_file():
        sys.exit("The pages are not built yet. In the web folder, run: npm install, then: npm run build")
    print(f"ScamShield is running at http://127.0.0.1:{PORT}/")
    names = {"local": "ON (free, on this computer)", "resemble": "ON (Resemble AI, paid)"}
    print("Video checking is", names.get(engine(), "OFF: ffmpeg or the models folder is missing"))
    print("AI chat is", "ON (Claude, paid)" if chat_key() else "OFF: the chat answers from its fixed list")
    try:
        print("Accounts are kept in", database().label)
    except StorageError as error:
        print("Accounts are OFF:", error)
    try:
        Server(("127.0.0.1", PORT), Handler).serve_forever()
    except KeyboardInterrupt:
        pass
