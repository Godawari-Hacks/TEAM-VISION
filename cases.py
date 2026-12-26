"""ScamShield requests: recovery help and mentor bookings, kept next to the accounts (see storage.py).

Only an account marked as owner can read them. To see or choose the owner, run one of these:
    python cases.py
    python cases.py owner name@example.com
"""

import re
import secrets
import sys
import time
from datetime import date, datetime, timedelta, timezone

import accounts
from accounts import AccountError, text
from chatbot import hide_secrets
from storage import StorageError, database

KINDS = {"money", "identity", "bank", "compensation"}
STATUSES = {"new", "working", "check", "paid", "done", "closed"}
MAX_DETAILS = 2000

# Mentor bookings. Prices are in rupees and must match the ones on the Mentors page (web/components/MentorForm.jsx).
PLANS = {
    "call": ("Quick call, 30 minutes", 299),
    "session": ("Full session, 1 hour", 799),
    "month": ("One month, 4 sessions", 1999),
}
MENTORS = {  # The names are examples until the real mentors are chosen.
    "wallets": "Anisha (example), wallets and banking",
    "accounts": "Rohan (example), social media accounts",
    "family": "Maya (example), family safety",
    "career": "Bikash (example), learning cyber security",
}
TIMES = {"morning": "morning, 7 to 11", "day": "daytime, 11 to 4", "evening": "evening, 4 to 8"}
MAX_DAYS_AHEAD = 60
NEPAL = timezone(timedelta(hours=5, minutes=45))
LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # Without 0, O, 1, I and L, which are easy to mix up.

PHONE = re.compile(r"\+?[\d\s()-]{7,20}")
by_address = accounts.Attempts(6, 15 * 60)
payments = accounts.Attempts(10, 15 * 60)
PAYMENT = "eSewa transaction code: "


def is_contact(value):
    if accounts.EMAIL.fullmatch(value):
        return len(value) <= 254
    return bool(PHONE.fullmatch(value)) and 7 <= sum(c.isdigit() for c in value) <= 15


def person(form):
    """The name and contact at the end of both forms, and the tick that lets us keep them."""
    name = " ".join(text(form, "name").split())
    contact = text(form, "contact").strip()
    if not name or len(name) > 60 or not name.isprintable():
        raise AccountError("Enter your name, up to 60 letters.", "name")
    if not is_contact(contact):
        raise AccountError("Enter a phone number or an email address.", "contact")
    if not isinstance(form, dict) or form.get("agree") is not True:
        raise AccountError("Tick this box so we may keep your request.", "agree")
    return {"name": name, "contact": contact}


def save(prefix, address, row):
    by_address.use_one(address)
    code = prefix + "".join(secrets.choice(LETTERS) for _ in range(6))
    database().add("cases", {**row, "code": code, "status": "new", "created": int(time.time())})
    return code


def book(form, address):
    """Book a mentor. No money moves here: the visitor pays in the eSewa app next (see paid)."""
    mentor, plan, part = text(form, "mentor"), text(form, "plan"), text(form, "time")
    goal = text(form, "details").strip()
    if mentor not in MENTORS:
        raise AccountError("Choose a mentor.")
    if plan not in PLANS:
        raise AccountError("Choose a call, a session or a month.")
    title, price = PLANS[plan]
    if form.get("price") != price:
        raise AccountError("This price has changed. Reload the page to see the new one.")
    if len(goal) < 10:
        raise AccountError("Write one sentence about what you want to learn.", "details")
    if len(goal) > 1000:
        raise AccountError("Use at most 1000 characters.", "details")
    today = datetime.now(NEPAL).date()
    try:
        day = date.fromisoformat(text(form, "day"))
    except ValueError:
        raise AccountError("Choose a day.", "day") from None
    if not today <= day <= today + timedelta(days=MAX_DAYS_AHEAD):
        raise AccountError(f"Choose a day from today up to {MAX_DAYS_AHEAD} days ahead.", "day")
    if part not in TIMES:
        raise AccountError("Choose a time.", "time")
    who = person(form)
    safe = hide_secrets(goal)
    lines = (title, f"Mentor: {MENTORS[mentor]}", f"Wants: {day:%A} {day.day} {day:%B %Y}, {TIMES[part]}", "", safe)
    code = save("MB-", address, {"kind": "mentor", "details": "\n".join(lines), "amount": price, **who})
    return {"code": code, "removed": safe != goal}


def paid(form, address):
    """The visitor says they paid. Only the owner can mark it as paid, after finding the code in eSewa."""
    code, proof = text(form, "code"), "".join(text(form, "proof").split()).upper()
    if re.fullmatch(r"[0-9]{3,6}", proof):
        raise AccountError("That looks like a PIN or OTP. Never share those. Enter the transaction code from the eSewa receipt.", "proof")
    if not re.fullmatch(r"[A-Z0-9-]{5,24}", proof):
        raise AccountError("Enter the transaction code from your eSewa receipt.", "proof")
    payments.use_one(address)
    found = database().find("cases", ("details", "status"), {"code": code, "kind": "mentor"})
    if not found:
        raise AccountError("We cannot find this booking. Contact us and say your booking number.", status=404)
    if found[0]["status"] in ("paid", "done", "closed"):
        raise AccountError("This booking is already finished. Contact us if something is wrong.", status=409)
    lines = found[0]["details"].split("\n")
    if lines[3].startswith(PAYMENT):  # Sent again, to correct a mistake.
        del lines[3]
    lines.insert(3, PAYMENT + proof)
    database().change("cases", {"details": "\n".join(lines), "status": "check"}, {"code": code})
    return {"code": code}


def add(form, address):
    kind = text(form, "kind")
    details = text(form, "details").strip()
    amount = re.sub(r"[\s,]", "", text(form, "amount"))
    if kind not in KINDS:
        raise AccountError("Choose what you need help with.", "kind")
    if len(details) < 20:
        raise AccountError("Tell us a little more, at least one full sentence.", "details")
    if len(details) > MAX_DETAILS:
        raise AccountError(f"Use at most {MAX_DETAILS} characters.", "details")
    if amount and not re.fullmatch(r"[0-9]{1,12}", amount):
        raise AccountError("Use numbers only, for example 25000.", "amount")
    who = person(form)
    # Codes, PINs and card numbers are cut out before anything is saved.
    safe = hide_secrets(details)
    code = save("SS-", address, {"kind": kind, "details": safe, "amount": int(amount) if amount else None, **who})
    return {"code": code, "removed": safe != details}


# ---------- For the owner ----------


def is_owner(token):
    user = accounts.user_id(token)
    return user is not None and bool(database().find("owners", ("user",), {"user": user}))


def requests():
    names = ("code", "kind", "details", "amount", "name", "contact", "status", "created")
    return database().find("cases", names, newest_first=True)


def saved(token):
    """All requests and accounts, newest first, or None for anyone but the owner. Never the passwords."""
    if not is_owner(token):
        return {"cases": None, "accounts": None}
    people = database().find("users", ("name", "email", "created"), newest_first=True)
    return {"cases": requests(), "accounts": people}


def change(form, token):
    """Set the status of a request, or delete it."""
    code, status = text(form, "code"), text(form, "status")
    if not is_owner(token):
        raise AccountError("Not allowed.", status=403)
    if status == "delete":
        done = database().remove("cases", {"code": code})
    elif status in STATUSES:
        done = database().change("cases", {"status": status}, {"code": code})
    else:
        raise AccountError("Not allowed.")
    if not done:
        raise AccountError("That request no longer exists.", status=404)
    return {"cases": requests()}


def main():
    db = database()
    if len(sys.argv) == 3 and sys.argv[1] == "owner":
        user = db.find("users", ("id",), {"email": sys.argv[2].strip().lower()})
        if not user:
            sys.exit("No account has that email. Sign up on the website first.")
        db.remove("owners", {"user >": 0})
        db.add("owners", {"user": user[0]["id"]})
    owners = [row["user"] for row in db.find("owners", ("user",))]
    for user in db.find("users", ("id", "email")):
        print(user["email"], "(owner: can read recovery requests)" if user["id"] in owners else "")


if __name__ == "__main__":
    try:
        main()
    except StorageError as error:
        sys.exit(f"Not working: {error}")
