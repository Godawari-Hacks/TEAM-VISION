"""Free video checker: looks for signs of AI in the picture and the voice, on this computer.

Models (in the models folder, all allow business use):
- video.onnx   GPTTrace AI-video detector v8, CC BY-SA 4.0
  https://huggingface.co/nakas/gpttrace-video-v8
- voice.onnx   Optional and left out for now: the voice model we tried was wrong too often, also on
  real voices. Without it the voice is reported as not checked.
- speech.onnx  Silero VAD, MIT: finds the parts where someone speaks
  https://github.com/snakers4/silero-vad

Known weak spot: the video model finds AI-made video, but not a face swapped onto a real video.
"""

import json
import math
import shutil
import site
import subprocess
from pathlib import Path

# The two helper libraries live in the project's own .venv folder.
site.addsitedir(str(Path(__file__).resolve().parent / ".venv" / "Lib" / "site-packages"))

try:
    import numpy as np
    import onnxruntime as ort
except ImportError:
    np = ort = None

MODELS = Path(__file__).resolve().parent / "models"
SIZE = 448
RATE = 16000
VOICE_WINDOW = 4 * RATE
VOICE_SECONDS = 60
MIN_SPEECH_SECONDS = 2

# The video model's makers set their alarm level at 2.08, which is 89%. At that level they measured
# false alarms on 3% or less of most kinds of real video, and 8.6% on polished stock footage.
ALARM_PERCENT = 89
CAUTION_PERCENT = 50

# A small file can unpack into a picture that fills the memory, so its size is read before it is opened.
MOST_PIXELS = 64_000_000


class Refused(Exception):
    """A file that is not opened, with a reason that is safe to show to visitors."""


def ready():
    tools = shutil.which("ffmpeg") and shutil.which("ffprobe")
    return bool(ort and tools and (MODELS / "video.onnx").is_file())


def run(tool, kind, path, *options, before=()):
    # The file is read only as the kind its first bytes show. Otherwise a text file named .mp4 could be
    # a list that makes ffmpeg open other files. Nothing outside this computer is ever opened.
    command = [tool, "-v", "error", "-protocol_whitelist", "file,pipe",
               *before, "-f", kind, "-i", path, *options]
    command = [str(part) for part in command]
    return subprocess.run(command, capture_output=True, stdin=subprocess.DEVNULL, timeout=120).stdout


def load(name):
    # Loaded for each check and then released, so the computer's memory is not held between checks.
    options = ort.SessionOptions()
    options.log_severity_level = 3
    options.enable_cpu_mem_arena = False
    return ort.InferenceSession(str(MODELS / name), options, providers=["CPUExecutionProvider"])


def to_chance(logit):
    return 1 / (1 + math.exp(-max(-30.0, min(30.0, float(logit)))))


def look_at(path, kind):
    """Picture speed and length of a file. Refuses a picture that is too large to open safely."""
    info = json.loads(run("ffprobe", kind, path, "-select_streams", "v:0", "-show_entries",
                          "stream=width,height,avg_frame_rate:format=duration", "-of", "json") or "{}")
    if not info.get("streams"):
        return None
    stream = info["streams"][0]
    if (stream.get("width") or 0) * (stream.get("height") or 0) > MOST_PIXELS:
        raise Refused("This picture is too large to open safely. Try a smaller copy or a screenshot.")
    top, _, bottom = stream.get("avg_frame_rate", "0/1").partition("/")
    rate = float(top) / float(bottom or 1) if float(bottom or 1) else 0
    return rate or 24, float(info.get("format", {}).get("duration") or 2)


def read_frames(path, kind, count, start=None, rate=None):
    scale = f"scale={SIZE}:{SIZE}:force_original_aspect_ratio=increase,crop={SIZE}:{SIZE}"
    filters = f"fps={rate},{scale}" if rate else scale
    # A photo has no start time, and ffmpeg reads nothing from a JPG when it is given one.
    seek = [] if start is None else ["-ss", f"{start:.3f}"]
    raw = run("ffmpeg", kind, path, "-an", "-vf", filters,
              "-frames:v", count, "-pix_fmt", "rgb24", "-f", "rawvideo", "-", before=["-max_pixels", MOST_PIXELS, "-threads", 4, *seek])
    whole = len(raw) // (SIZE * SIZE * 3) * SIZE * SIZE * 3
    return np.frombuffer(raw[:whole], np.uint8).reshape(-1, SIZE, SIZE, 3)


def sample_frames(path, kind, rate, length):
    """16 frames from the middle, as the model expects: 8 in a row, then 8 spread over 2 seconds."""
    in_a_row = read_frames(path, kind, 8, max(0, length - 8 / rate - 0.1) / 2)
    spread = read_frames(path, kind, 8, max(0, length - 2) / 2, rate=4)
    return [*in_a_row, *spread]


# The model's makers use all 16 frames. Each one takes seconds on a laptop, and in our own test these
# six gave the same verdict on every clip, so only they are checked.
USED_FRAMES = (0, 4, 7, 8, 11, 15)


# In a longer video the start and the end are looked at too, so an AI part cannot hide outside the middle.
# The alarm level was measured on the middle, so these two only ever raise a caution.
LONG_SECONDS = 6
EDGE_FRAMES = 2


def video_scores(path, kind):
    """Chance that the picture is AI-made (0 to 1) for the "middle", "start" and "end" of a video.

    A part that was not looked at or could not be read is None.
    """
    seen = look_at(path, kind)
    if not seen:
        return {"middle": None, "start": None, "end": None}
    rate, length = seen
    found = sample_frames(path, kind, rate, length)
    parts = {"middle": [found[i] for i in USED_FRAMES if i < len(found)], "start": [], "end": []}
    if length >= LONG_SECONDS:
        parts["start"] = list(read_frames(path, kind, EDGE_FRAMES, length * 0.1, rate=2))
        parts["end"] = list(read_frames(path, kind, EDGE_FRAMES, length * 0.85, rate=2))
    logits = score_frames([frame for frames in parts.values() for frame in frames])
    scores = {}
    for name, frames in parts.items():
        own, logits = logits[: len(frames)], logits[len(frames):]
        # Both frames at an edge must agree, so one odd frame is not enough.
        scores[name] = to_chance(np.median(own) if name == "middle" else min(own)) if own else None
    return scores


def picture_score(path, kind):
    """Chance that a photo is AI-made (0 to 1), or None when it could not be read.

    The model was made for video frames. In our own test it also told AI pictures from real photos.
    """
    if not look_at(path, kind):
        return None
    frames = read_frames(path, kind, 1)
    return to_chance(score_frames(frames)[0]) if len(frames) else None


def score_frames(frames):
    if not len(frames):
        return []
    model = load("video.onnx")
    return [
        model.run(None, {"pixel_values": (frame.astype(np.float32) / 127.5 - 1).transpose(2, 0, 1)[None]})[0].item()
        for frame in frames
    ]


def keep_speech(sound):
    """Drop music, noise and silence: the voice model only understands speech."""
    model = load("speech.onnx")
    state = np.zeros((2, 1, 128), np.float32)
    context = np.zeros(64, np.float32)
    kept = []
    for start in range(0, len(sound) - 511, 512):
        chunk = sound[start : start + 512]
        window = np.concatenate([context, chunk])[None]
        chance, state = model.run(None, {"input": window, "state": state, "sr": np.array(RATE, np.int64)})
        context = chunk[-64:]
        if chance.item() > 0.5:
            kept.append(chunk)
    return np.concatenate(kept) if kept else np.zeros(0, np.float32)


def voice_score(path, kind):
    """Chance that the voice is AI-made (0 to 1), or None when there is too little speech to judge."""
    if not (MODELS / "voice.onnx").is_file() or not (MODELS / "speech.onnx").is_file():
        return None
    raw = run("ffmpeg", kind, path, "-t", VOICE_SECONDS, "-vn", "-ac", "1", "-ar", RATE, "-f", "f32le", "-")
    speech = keep_speech(np.frombuffer(raw[: len(raw) // 4 * 4], np.float32))
    if len(speech) < MIN_SPEECH_SECONDS * RATE:
        return None
    if len(speech) < VOICE_WINDOW:
        speech = np.resize(speech, VOICE_WINDOW)  # Repeats the sound to fill one window.
    windows = min(4, len(speech) // VOICE_WINDOW)
    model = load("voice.onnx")
    name = model.get_inputs()[0].name
    logits = []
    for start in np.linspace(0, len(speech) - VOICE_WINDOW, windows).astype(int):
        part = speech[start : start + VOICE_WINDOW]
        part = (part - part.mean()) / np.sqrt(part.var() + 1e-7)
        human, ai = model.run(None, {name: part[None].astype(np.float32)})[0].ravel()[:2]
        logits.append(ai - human)
    return to_chance(np.mean(logits))
