"""Where ScamShield keeps its accounts and requests.

With SUPABASE_URL and SUPABASE_SECRET_KEY in .env, everything is kept in Supabase (first run
supabase-setup.sql there). Without them, it is kept in the file data/accounts.db.

    python storage.py         shows which database is in use and whether it works
    python storage.py move    copies the accounts and requests from the file to Supabase
"""

import http.client
import json
import os
import re
import sqlite3
import sys
import time
from contextlib import closing
from pathlib import Path
from urllib.parse import urlencode, urlsplit

ROOT = Path(__file__).resolve().parent
DATABASE = Path(os.environ.get("ACCOUNTS_DB") or ROOT / "data" / "accounts.db")
TABLES = ("users", "sessions", "cases", "owners")


class StorageError(Exception):
    """The database cannot be used. The reason is for the owner, not for visitors."""


class Duplicate(Exception):
    """A row with this email or code already exists."""


# ---------- Settings ----------


def read_env():
    """Read .env each time, so a new key works without a restart."""
    values = {}
    try:
        for line in (ROOT / ".env").read_text(encoding="utf-8-sig").splitlines():
            name, sep, value = line.partition("=")
            if sep and not name.strip().startswith("#"):
                values[name.strip()] = value.strip().strip("\"'")
    except FileNotFoundError:
        pass
    return values


def setting(name):
    return os.environ[name] if name in os.environ else read_env().get(name, "")


# Both databases below offer the same four actions. `where` holds the values a row must have.
# A name ending in " >" or " <" compares instead. Table and column names never come from visitors.


# ---------- The file on this computer ----------


class LocalFile:
    label = "the file data/accounts.db on this computer"

    def _connect(self):
        DATABASE.parent.mkdir(exist_ok=True)
        db = sqlite3.connect(DATABASE, timeout=10)
        db.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
                password TEXT NOT NULL, created INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS cases (
                code TEXT PRIMARY KEY, kind TEXT NOT NULL, details TEXT NOT NULL, amount INTEGER,
                name TEXT NOT NULL, contact TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS owners (user INTEGER PRIMARY KEY REFERENCES users(id));
            """
        )
        return db

    def _run(self, sql, values):
        try:
            with closing(self._connect()) as db, db:
                done = db.execute(sql, values)
                return done.fetchall(), done.rowcount
        except sqlite3.IntegrityError as error:
            raise Duplicate from error
        except sqlite3.Error as error:
            raise StorageError(f"data/accounts.db: {error}") from error

    @staticmethod
    def _where(where):
        parts = [f"{name} ?" if name[-1] in "<>" else f"{name} = ?" for name in where]
        return (" WHERE " + " AND ".join(parts) if parts else ""), list(where.values())

    def find(self, table, columns, where=None, newest_first=False):
        condition, values = self._where(where or {})
        order = " ORDER BY created DESC, rowid DESC" if newest_first else ""
        rows, _ = self._run(f"SELECT {', '.join(columns)} FROM {table}{condition}{order}", values)
        return [dict(zip(columns, row)) for row in rows]

    def add(self, table, row):
        marks = ", ".join("?" * len(row))
        self._run(f"INSERT INTO {table} ({', '.join(row)}) VALUES ({marks})", list(row.values()))

    def change(self, table, changes, where):
        condition, values = self._where(where)
        sets = ", ".join(f"{name} = ?" for name in changes)
        return self._run(f"UPDATE {table} SET {sets}{condition}", [*changes.values(), *values])[1]

    def remove(self, table, where):
        condition, values = self._where(where)
        return self._run(f"DELETE FROM {table}{condition}", values)[1]


# ---------- Supabase ----------


class Supabase:
    label = "Supabase"
    _idle = []  # Open connections and when they were last used. Reusing one saves most of the wait.

    def __init__(self, url, key):
        # The address of the dashboard page is easy to copy by mistake, and it names the project too.
        page = re.search(r"supabase\.com/dashboard/project/([a-z0-9]+)", url)
        parts = urlsplit(f"https://{page[1]}.supabase.co" if page else url)
        self.secure, self.host = parts.scheme == "https", parts.netloc
        if not self.host or not (self.secure or parts.hostname == "127.0.0.1"):
            raise StorageError("SUPABASE_URL in .env must look like https://abcdefgh.supabase.co")
        if not key:
            raise StorageError("SUPABASE_SECRET_KEY is missing in .env")
        if key.startswith("sb_publishable_"):
            raise StorageError("SUPABASE_SECRET_KEY in .env is the publishable key. Use the secret key (sb_secret_...)")
        if not re.fullmatch(r"[\w.-]+", key, re.ASCII):
            raise StorageError("SUPABASE_SECRET_KEY in .env was not copied completely. Copy it again")
        self.headers = {"apikey": key, "Content-Type": "application/json", "User-Agent": "python-server"}
        if key.startswith("eyJ"):  # The older service_role key also needs this one. New keys must not send it.
            self.headers["Authorization"] = f"Bearer {key}"

    def _connection(self, reuse):
        while reuse and self._idle:
            host, connection, used = self._idle.pop()
            if host == self.host and time.monotonic() - used < 20:
                return connection
            connection.close()
        kind = http.client.HTTPSConnection if self.secure else http.client.HTTPConnection
        return kind(self.host, timeout=15)

    def _call(self, method, table, query, body=None):
        path = f"/rest/v1/{table}?{urlencode(query)}"
        data = None if body is None else json.dumps(body).encode()
        headers = {**self.headers, "Prefer": "return=representation"}
        # An open connection may have ended meanwhile, so try once more on a new one. Adding a row always
        # starts on a new one, because trying that twice could add it twice.
        tries = [False] if method == "POST" else [True, False]
        for reuse in tries:
            connection = self._connection(reuse)
            try:
                connection.request(method, path, data, headers)
                response = connection.getresponse()
                status, raw = response.status, response.read()
                break
            except (OSError, http.client.HTTPException) as error:
                connection.close()
                if not reuse:
                    raise StorageError(f"Supabase could not be reached: {error}") from error
        self._idle.append((self.host, connection, time.monotonic()))
        try:
            answer = json.loads(raw or b"[]")
        except ValueError:
            answer = {}
        if status < 300 and isinstance(answer, list):
            return answer
        code = answer.get("code") if isinstance(answer, dict) else None
        if code == "23505":
            raise Duplicate
        reasons = {
            "PGRST205": "the tables are missing. Run supabase-setup.sql in the SQL Editor",
            "42P01": "the tables are missing. Run supabase-setup.sql in the SQL Editor",
            "42501": "the key may not use the tables. Use the secret key and run supabase-setup.sql",
        }
        reason = reasons.get(code) or ("the key in .env was not accepted" if status in (401, 403) else f"code {code}")
        raise StorageError(f"Supabase answered {status}: {reason}")

    @staticmethod
    def _where(where):
        signs = {">": "gt", "<": "lt"}
        return [(name.split()[0], f"{signs.get(name[-1], 'eq')}.{value}") for name, value in where.items()]

    def find(self, table, columns, where=None, newest_first=False):
        # Supabase returns at most 1000 rows at a time.
        query = [("select", ",".join(columns)), *self._where(where or {})]
        if newest_first:
            query.append(("order", "created.desc,id.desc"))
        return self._call("GET", table, query)

    def add(self, table, row):
        self._call("POST", table, [], row)

    def change(self, table, changes, where):
        return len(self._call("PATCH", table, self._where(where), changes))

    def remove(self, table, where):
        return len(self._call("DELETE", table, self._where(where)))


def database():
    """The database in use. Half-finished Supabase settings are an error, never a quiet switch to the file."""
    url, key = setting("SUPABASE_URL"), setting("SUPABASE_SECRET_KEY")
    return Supabase(url, key) if url or key else LocalFile()


# ---------- Command line ----------


def move():
    """Copy accounts, requests and the owner. Rows that are already in Supabase are left alone."""
    old, new = LocalFile(), database()
    if isinstance(new, LocalFile):
        raise StorageError("SUPABASE_URL and SUPABASE_SECRET_KEY are not in .env yet")
    counts = {"users": 0, "cases": 0}
    ids = {}
    for table, unique in (("users", "email"), ("cases", "code")):
        columns = {
            "users": ("id", "email", "name", "password", "created"),
            "cases": ("code", "kind", "details", "amount", "name", "contact", "status", "created"),
        }[table]
        for row in reversed(old.find(table, columns, newest_first=True)):
            old_id = row.pop("id", None)  # Supabase gives each account its own number.
            try:
                new.add(table, row)
                counts[table] += 1
            except Duplicate:
                pass
            if old_id is not None:
                ids[old_id] = new.find("users", ("id",), {unique: row[unique]})[0]["id"]
    if not new.find("owners", ("user",)):
        for owner in old.find("owners", ("user",)):
            new.add("owners", {"user": ids[owner["user"]]})
    print(f"Copied {counts['users']} accounts and {counts['cases']} requests to Supabase.")


if __name__ == "__main__":
    try:
        if sys.argv[1:] == ["move"]:
            move()
        db = database()
        print("In use:", db.label)
        for table in TABLES:
            column = "token" if table == "sessions" else "user" if table == "owners" else "created"
            print(f"  {table}: {len(db.find(table, (column,)))}")
    except StorageError as error:
        sys.exit(f"Not working: {error}")
