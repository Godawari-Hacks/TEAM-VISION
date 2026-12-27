"""Puts ScamShield on the internet from this computer, for free.

Start it with:  .venv\\Scripts\\python.exe online.py
Stop it with:   Ctrl+C

It opens a Cloudflare quick tunnel and prints a public https address. The site is online only while
this runs and the computer is awake and connected. Every start gives a new address.

Needs cloudflared once:  winget install Cloudflare.cloudflared
"""

import os
import re
import shutil
import subprocess
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = os.environ.get("PORT", "5500")
ADDRESS = re.compile(r"https://([a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com)")


def find_cloudflared():
    # A terminal that was open during the installation does not find it by name yet.
    usual = [Path(os.environ.get(name, "")) / "cloudflared" / "cloudflared.exe" for name in ("ProgramFiles(x86)", "ProgramFiles")]
    return shutil.which("cloudflared") or next((str(path) for path in usual if path.is_file()), None)


def main():
    program = find_cloudflared()
    if not program:
        sys.exit("cloudflared is missing. Run: winget install Cloudflare.cloudflared")
    tunnel = subprocess.Popen(
        [program, "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{PORT}"],
        stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
        text=True, encoding="utf-8", errors="replace",
    )
    server = None
    try:
        host = None
        for line in tunnel.stderr:
            if found := ADDRESS.search(line):
                host = found[1]
                break
            if " ERR " in line:
                print(line.strip(), file=sys.stderr)
        if not host:
            sys.exit("The tunnel did not start. Check the internet connection and try again.")
        # Keep reading, because the tunnel would stop when nobody empties its messages.
        threading.Thread(target=lambda: [None for _ in tunnel.stderr], daemon=True).start()
        print(f"ScamShield is online at https://{host}/", flush=True)
        server = subprocess.Popen([sys.executable, "-u", str(ROOT / "server.py")], env={**os.environ, "PUBLIC_HOST": host})
        # When one of the two stops, stop the other too.
        while server.poll() is None:
            try:
                server.wait(timeout=2)
            except subprocess.TimeoutExpired:
                if tunnel.poll() is not None:
                    sys.exit("The tunnel closed. Start online.py again to get a new address.")
        sys.exit("The server stopped. Is another copy already running?")
    except KeyboardInterrupt:
        pass
    finally:
        for process in (server, tunnel):
            if process and process.poll() is None:
                process.terminate()


if __name__ == "__main__":
    main()
