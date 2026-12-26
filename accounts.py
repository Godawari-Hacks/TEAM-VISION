"""ScamShield accounts: sign up, log in and log out. storage.py decides where it is kept.

Passwords are never stored. Only a slow, salted hash is, so a stolen copy does not reveal them.
"""

import hashlib
import hmac
import re
import secrets
import threading
import time

from storage import Duplicate, database

STAY_LOGGED_IN = 30 * 24 * 60 * 60  # 30 days, in seconds
MIN_PASSWORD, MAX_PASSWORD = 8, 200
TOO_COMMON = {"password", "password1", "password123", "12345678", "123456789", "1234567890", "qwertyuiop", "11111111", "nepal123"}

EMAIL = re.compile(r"[^\s@<>\"',;]+@[^\s@<>\"',;]+\.[^\s@<>\"',;.]{2,}")


class AccountError(Exception):
    """A problem the visitor can fix. `field` names the box it belongs to."""

    def __init__(self, message, field=None, status=400):
        super().__init__(message)
        self.field, self.status = field, status


# ---------- Passwords ----------

# Each hash needs 32 MB for a moment, so only two run at once.
_hashing = threading.Semaphore(2)


def hash_password(password, salt=None):
    salt = salt or secrets.token_bytes(16)
    with _hashing:
        digest = hashlib.scrypt(password.encode(), salt=salt, n=2**15, r=8, p=3, maxmem=64 * 1024 * 1024)
    return f"{salt.hex()}:{digest.hex()}"


def is_password(password, stored):
    salt = bytes.fromhex(stored.partition(":")[0])
    return hmac.compare_digest(hash_password(password, salt), stored)


# ---------- Guessing limits ----------


class Attempts:
    """Allows a number of tries per person within a time window."""

    def __init__(self, most, seconds):
        self.most, self.seconds = most, seconds
        self.tries, self.lock = {}, threading.Lock()

    def use_one(self, who):
        now = time.monotonic()
        with self.lock:
            self.tries = {k: v for k, v in self.tries.items() if v[-1] > now - self.seconds}
            recent = [t for t in self.tries.get(who, []) if t > now - self.seconds]
            if len(recent) >= self.most:
                raise AccountError("Too many tries. Please wait 15 minutes and try again.", status=429)
            self.tries[who] = [*recent, now]

    def forget(self, who):
        with self.lock:
            self.tries.pop(who, None)


by_email = Attempts(8, 15 * 60)
by_address = Attempts(40, 15 * 60)


# ---------- Actions ----------


def text(form, name):
    value = form.get(name) if isinstance(form, dict) else None
    # Broken characters, which a database would refuse, are dropped.
    return value.replace("\0", "").encode("utf-8", "ignore").decode() if isinstance(value, str) else ""


def sign_up(form, address):
    name = " ".join(text(form, "name").split())
    email = text(form, "email").strip().lower()
    password = text(form, "password")
    if not name or len(name) > 60 or not name.isprintable():
        raise AccountError("Enter your name, up to 60 letters.", "name")
    if len(email) > 254 or not EMAIL.fullmatch(email):
        raise AccountError("Enter an email address like name@example.com.", "email")
    if len(password) < MIN_PASSWORD:
        raise AccountError(f"Use at least {MIN_PASSWORD} characters.", "password")
    if len(password) > MAX_PASSWORD:
        raise AccountError(f"Use at most {MAX_PASSWORD} characters.", "password")
    if password.lower() in TOO_COMMON or password.lower() == email:
        raise AccountError("That password is easy to guess. Try four unrelated words.", "password")
    by_address.use_one(address)
    stored = hash_password(password)
    db = database()
    try:
        db.add("users", {"email": email, "name": name, "password": stored, "created": int(time.time())})
    except Duplicate as error:
        raise AccountError("This email already has an account. Log in instead.", "email", 409) from error
    user = db.find("users", ("id",), {"email": email})[0]
    return {"name": name, "email": email}, start_session(user["id"])


_nobody = hash_password(secrets.token_hex(8))


def log_in(form, address):
    email = text(form, "email").strip().lower()[:254]
    password = text(form, "password")[:MAX_PASSWORD]
    if not email:
        raise AccountError("Enter your email address.", "email")
    if not password:
        raise AccountError("Enter your password.", "password")
    by_address.use_one(address)
    by_email.use_one(email)
    user = next(iter(database().find("users", ("id", "name", "password"), {"email": email})), None)
    # An unknown email takes just as long, so the time does not reveal who has an account.
    correct = is_password(password, user["password"] if user else _nobody)
    if not user or not correct:
        raise AccountError("The email or password is not correct.", "password", 401)
    by_email.forget(email)
    return {"name": user["name"], "email": email}, start_session(user["id"])


# ---------- Staying logged in ----------


def fingerprint(token):
    # Only this is stored, so a copy of the database cannot be used to log in as someone.
    return hashlib.sha256(token.encode()).hexdigest()


def start_session(user):
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    db = database()
    db.remove("sessions", {"expires <": now})
    db.add("sessions", {"token": fingerprint(token), "user": user, "expires": now + STAY_LOGGED_IN})
    return token


def user_id(token):
    """The number of the account that is logged in, or None."""
    if not token:
        return None
    found = database().find("sessions", ("user",), {"token": fingerprint(token), "expires >": int(time.time())})
    return found[0]["user"] if found else None


def who_is(token):
    user = user_id(token)
    return next(iter(database().find("users", ("name", "email"), {"id": user})), None) if user else None


def log_out(token):
    if token:
        database().remove("sessions", {"token": fingerprint(token)})
