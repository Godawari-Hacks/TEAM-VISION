# ScamShield

Checks messages, links, pictures and videos for scams. It has a Next.js site (`web`), a Python server
(`server.py`) and a browser extension (`extension`).

## Run it on your computer (Windows)

Install these first:

- [Python 3.13](https://www.python.org/downloads/)
- [Node.js 22 or newer](https://nodejs.org/)
- FFmpeg, for video and picture checks: `winget install Gyan.FFmpeg`

Then open a new terminal in this folder and run these once:

```
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe get_model.py
cd web
npm ci
npm run build
cd ..
```

`get_model.py` downloads the video model (634 MB).

Start the site:

```
.\.venv\Scripts\python.exe server.py
```

Open http://localhost:5500/

## Accounts and keys

The site runs without any keys. Accounts and requests are then saved in the `data` folder on your computer.

To use your own database or the paid services, copy `.env.example` to `.env` and fill it in. `.env` holds
secrets, so it is never uploaded.

## Put it online for a while

```
winget install Cloudflare.cloudflared
.\.venv\Scripts\python.exe online.py
```

It prints a public address. The site stays online only while this runs and your computer is awake, and
every start gives a new address.

GitHub stores the code but does not run it. The site needs a computer or a server that runs Python.

## Models

- Video: [GPTTrace AI-video detector v8](https://huggingface.co/nakas/gpttrace-video-v8), CC BY-SA 4.0
- Speech: [Silero VAD](https://github.com/snakers4/silero-vad), MIT
