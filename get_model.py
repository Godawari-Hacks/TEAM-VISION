"""Downloads the video checking model, which is too large to keep on GitHub (634 MB).

Run it once:  python get_model.py
"""

import hashlib
import sys
import urllib.request
from pathlib import Path

# GPTTrace AI-video detector v8, CC BY-SA 4.0: https://huggingface.co/nakas/gpttrace-video-v8
URL = "https://huggingface.co/nakas/gpttrace-video-v8/resolve/main/onnx/frames_fp16w.onnx"
SHA256 = "ef347d40d026370900653ab707e1dd66087af5686593eecb0b19a6b1c5d90819"
TARGET = Path(__file__).resolve().parent / "models" / "video.onnx"


def fingerprint(path):
    with open(path, "rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def main():
    if TARGET.is_file() and fingerprint(TARGET) == SHA256:
        print("The model is already here.")
        return
    TARGET.parent.mkdir(exist_ok=True)
    part = TARGET.with_suffix(".part")

    def progress(blocks, size, total):
        print(f"\rDownloading {min(100, blocks * size * 100 // max(total, 1))}%", end="", flush=True)

    urllib.request.urlretrieve(URL, part, progress)
    print()
    if fingerprint(part) != SHA256:
        part.unlink()
        sys.exit("The downloaded file is damaged. Run this again.")
    part.replace(TARGET)
    print("Saved", TARGET)


if __name__ == "__main__":
    main()
