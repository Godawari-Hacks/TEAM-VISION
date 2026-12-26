// What the analyzer does with a message, link, video, image or file. components/Checker.jsx shows it.
// Text and links use the warning-sign rules (lib/rules.js), which run in the browser. Videos are checked by server.py.
// It can miss scams, so it never reports that something is safe.
import { readFile } from "./email";
import { remember } from "./history";
import { keep, peek } from "./kept";
import { readPicture, tooLarge } from "./read-image";
import { analyzeText, checkLink, checkOddLink, levelFor, parseLink } from "./rules";
import { shownRisk, videoVerdict } from "./verdicts";

/* ---------- The result box ---------- */

let running = null; // The video or image check in progress, if any.

export function clearResult() {
  running?.abort();
  running = null;
  keep("busy", "");
  keep("result", null);
}

function show(result) {
  clearResult();
  keep("result", result);
}

const say = (message, more) => show({ message, ...more });

/** Shows a list of warning signs and gives back its level: "high", "caution" or "none". */
function showFound(found, more) {
  const level = levelFor(found);
  show({ found, level, ...more });
  return level;
}

export function openTab(tab) {
  clearResult();
  keep("tab", tab);
}

/** The example messages in the Scam Library. They are not the visitor's own, so they stay out of the history. */
export function tryExample(text) {
  openTab("message");
  keep("message", text);
  showFound(analyzeText(text));
}

/* ---------- Message, link and file ---------- */

// Each check gives back the id of the box to fix, if something is missing.

export function checkText(raw) {
  const text = raw.trim();
  if (!text) {
    say("Paste a message first.");
    return "message";
  }
  remember(text, "message", showFound(analyzeText(text)));
}

export function checkAddress(raw) {
  const odd = checkOddLink(raw);
  if (odd) {
    remember("Not a website address", "link", showFound(odd));
    return;
  }
  const url = raw.trim() && !/\s/.test(raw.trim()) && parseLink(raw);
  if (!url) {
    say("Enter one full link, such as www.example.com.");
    return "link";
  }
  remember(url.hostname, "link", showFound(checkLink(url)));
}

export async function checkFile(file) {
  try {
    remember(file.name, "file", showFound(await readFile(file)));
  } catch (error) {
    // Only our own messages are plain Errors.
    const ours = error.constructor === Error && error.message;
    say(ours || "That file could not be read. Try copying its text into the Message tab.");
  }
}

/* ---------- Video ---------- */

const VIDEO_TYPE = /\.(mp4|mov|webm|mkv|avi|3gp)$/i;

export async function checkVideo({ file, asksMoney, needsConsent, agreed }) {
  if (running) return;
  const problem =
    (!file && ["Choose a video first.", "video"]) ||
    (!VIDEO_TYPE.test(file.name) && ["Choose an MP4, MOV, WEBM, MKV, AVI or 3GP video.", "video"]) ||
    (file.size > 50 * 1024 * 1024 && ["Choose a video smaller than 50 MB.", "video"]) ||
    (needsConsent && !agreed && ["Tick the box to allow sending this video, then try again.", "video-consent"]);
  if (problem) {
    say(problem[0]);
    return problem[1];
  }

  say("Checking the video. This takes about a minute or two, so keep this page open.");
  const check = (running = new AbortController());
  keep("busy", "video");
  try {
    const response = await fetch("/api/check-video", {
      method: "POST",
      headers: { "X-Video-Type": file.name.match(VIDEO_TYPE)[0].toLowerCase() },
      body: file,
      signal: check.signal,
    });
    const data = await response.json();
    if (check.signal.aborted) return;
    if (!response.ok) throw new Error(data.error);
    const verdict = videoVerdict(data, asksMoney);
    show({ video: data, verdict, level: verdict.level });
    remember(file.name, "video", verdict.level, shownRisk(data));
  } catch (error) {
    // Leaving the tab cancels the check, so there is nothing to report.
    if (check.signal.aborted) return;
    const known = error instanceof TypeError || error instanceof SyntaxError ? "" : error.message;
    say(known || "The video could not be sent. Check your connection and try again.");
  }
}

/* ---------- Image ---------- */

export const NO_IMAGE = { file: null, url: "", words: "", asked: false, wantsAI: false, ai: null };
const MOST_BYTES = 15 * 1024 * 1024;

const image = () => peek("image", NO_IMAGE);
export const changeImage = (part) => keep("image", { ...image(), ...part });

export function chooseImage(file) {
  clearResult();
  URL.revokeObjectURL(image().url);
  const fresh = { ...NO_IMAGE, wantsAI: image().wantsAI };
  if (file && (!/^image\/(jpeg|png|webp|gif|bmp|avif)$/.test(file.type) || file.size > MOST_BYTES)) {
    keep("image", fresh);
    say("Choose a JPG, PNG or WEBP picture smaller than 15 MB.");
    return;
  }
  keep("image", file ? { ...fresh, file, url: URL.createObjectURL(file) } : fresh);
}

/** A new choice needs a new check, not only another look at the words. */
export function wantAI(wantsAI) {
  clearResult();
  changeImage({ wantsAI, ai: null, asked: false });
}

async function askAI(file, signal) {
  const response = await fetch("/api/check-image", {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: file,
    signal,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error);
  return data;
}

// A screenshot breaks sentences over several lines, and the first letter of OTP is often misread.
const tidy = (text) =>
  text.replace(/[ \t]*\n[ \t]*/g, " ").replace(/\b[0O]TP\b/gi, "OTP").replace(/[ओऔ]टीपी/g, "ओटीपी");
const hasWords = (text) => (text.match(/[a-z]{3,}|[\u0900-\u097f]{2,}/gi) || []).length >= 3;

function judge(note) {
  const { words, ai } = image();
  const text = tidy(words.trim());
  if (!text && !ai) {
    say("Type the words from the picture first.", { note, scroll: true });
    return "image-words";
  }
  const found = analyzeText(text);
  // An AI-made picture is a reason for care, but on its own it is not proof of a scam.
  if (ai && ai.risk >= ai.caution) {
    found.push({ weight: 2, reason: ai.risk >= ai.high ? "The picture looks AI-made" : "The picture has some signs of AI" });
  }
  remember(text || "Photo", "image", showFound(found, { ai, note, scroll: true }));
}

export async function checkImage() {
  if (running) return;
  const { file, asked, wantsAI } = image();
  if (asked) return judge();
  if (!file) {
    say("Choose a picture first.");
    return "image";
  }

  say(
    wantsAI
      ? "Checking your picture. This takes about half a minute."
      : "Reading the words in your picture. This takes a few seconds."
  );
  const check = (running = new AbortController());
  keep("busy", "image");
  let words = "";
  let problem = "";
  try {
    words = await readPicture(file, check.signal);
    if (!hasWords(words)) problem = "No clear words were found in this picture. Type the words below, then check again.";
  } catch (error) {
    problem = tooLarge(error)
      ? "This picture is too large to open safely. Type its words below, or try a screenshot of it."
      : "This picture could not be read. Type its words below, then check again.";
  }
  let ai = null;
  let failed = "";
  if (wantsAI && !check.signal.aborted) {
    try {
      ai = await askAI(file, check.signal);
    } catch (error) {
      failed = (!(error instanceof TypeError) && error.message) || "The AI check could not connect.";
    }
  }
  if (check.signal.aborted) return;
  changeImage({ words: problem ? "" : words, asked: true, ai });
  if (problem && !ai) say(problem, { note: failed, scroll: true });
  else judge(failed);
}
