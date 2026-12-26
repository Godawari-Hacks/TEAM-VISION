// ScamShield analyzer: text and links use the warning-sign rules in extension/rules.js, which run in the browser.
// Videos are checked by server.py.
// It can miss scams, so it never reports that something is safe.

const $ = (selector) => document.querySelector(selector);

/* ---------- Result ---------- */

const resultBox = $("#result");
let runningCheck = null; // The video or image check in progress, if any.
const visual = $("#visual");

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `./assets/icons.svg#${name}`);
  svg.append(use);
  return svg;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function showMessage(text) {
  clearResult();
  resultBox.append(element("p", text));
  resultBox.hidden = false;
}

function clearResult() {
  runningCheck?.abort();
  runningCheck = null;
  resultBox.replaceChildren();
  resultBox.removeAttribute("data-level");
  visual.removeAttribute("data-level");
  document.querySelectorAll("[data-sign]").forEach((card) => card.classList.remove("found"));
  resultBox.hidden = true;
}

function showResult(found) {
  const level = levelFor(found);
  const info = LEVELS[level];
  clearResult();

  const heading = element("h2");
  heading.append(icon(info.icon), info.title);
  resultBox.append(heading);

  if (found.length) {
    const list = element("ul");
    [...new Set(found.map((item) => item.reason))].forEach((reason) => list.append(element("li", reason)));
    resultBox.append(list);
  }
  resultBox.append(element("p", info.next));
  resultBox.dataset.level = level;
  resultBox.hidden = false;

  visual.dataset.level = level;
  found.forEach((item) => item.sign && $(`[data-sign="${item.sign}"]`)?.classList.add("found"));
  return level;
}

/* ---------- History (this browser only) ---------- */

const HISTORY_KEY = "scamshield-history";
const historyList = $("#history-list");

function readHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY));
    return Array.isArray(saved) ? saved.filter((item) => item && LEVELS[item.level]) : [];
  } catch {
    return [];
  }
}

function writeHistory(items) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    // Storage is blocked or full: the check still works, history is simply not kept.
  }
}

function timeAgo(time) {
  const minutes = Math.floor((Date.now() - time) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  return new Date(time).toLocaleDateString();
}

function renderHistory(items = readHistory()) {
  historyList.replaceChildren(
    ...items.map((item) => {
      const row = element("li");
      row.dataset.level = item.level;
      const text = element("span", "", "history-text");
      text.append(element("b", item.label), element("span", `${timeAgo(item.time)}, ${item.kind}`));
      row.append(icon(LEVELS[item.level].icon), text, element("span", Number.isInteger(item.percent) ? `${item.percent}% AI risk` : LEVELS[item.level].short, "tag"));
      return row;
    })
  );
  $("#history-empty").hidden = items.length > 0;
  $("#clear-history").hidden = items.length === 0;
}

function remember(label, kind, level, percent) {
  // Digits are masked so codes and account numbers are not kept.
  const masked = label.replace(/\s+/g, " ").trim().replace(/\d(?<!\.mp4)/gi, "•");
  const short = masked.length > 42 ? `${masked.slice(0, 42)}…` : masked;
  const items = [{ label: short, kind, level, percent, time: Date.now() }, ...readHistory()].slice(0, 3);
  writeHistory(items);
  renderHistory(items);
}

$("#clear-history").addEventListener("click", () => {
  writeHistory([]);
  renderHistory([]);
});

/* ---------- Forms ---------- */

const messageBox = $("#message");
const linkBox = $("#link");

messageBox.addEventListener("input", () => {
  $("#counter").textContent = `${messageBox.value.length} / 2000`;
});

$("#pane-message").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = messageBox.value.trim();
  if (!text) {
    showMessage("Paste a message first.");
    messageBox.focus();
    return;
  }
  remember(text, "message", showResult(analyzeText(text)));
});

$("#pane-link").addEventListener("submit", (event) => {
  event.preventDefault();
  const odd = checkOddLink(linkBox.value);
  if (odd) {
    remember("Not a website address", "link", showResult(odd));
    return;
  }
  const url = linkBox.value.trim() && !/\s/.test(linkBox.value.trim()) && parseLink(linkBox.value);
  if (!url) {
    showMessage("Enter one full link, such as www.example.com.");
    linkBox.focus();
    return;
  }
  remember(url.hostname, "link", showResult(checkLink(url)));
});

$("#file").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    remember(file.name, "file", showResult(await readFile(file)));
  } catch (error) {
    // Only our own messages are plain Errors.
    const ours = error.constructor === Error && error.message;
    showMessage(ours || "That file could not be read. Try copying its text into the Message tab.");
  }
  event.target.value = "";
});

/* ---------- Video ---------- */

const videoForm = $("#pane-video");
const videoButton = videoForm.querySelector(".primary");
const VIDEO_TYPE = /\.(mp4|mov|webm|mkv|avi|3gp)$/i;

// The site also works without server.py; then only the video check is off.
async function readVideoStatus() {
  const note = $("#video-note span");
  const response = await fetch("./api/status").catch(() => null);
  const { engine, seconds, images } = response?.ok ? await response.json() : {};
  $("#image-ai-row").hidden = !images;
  videoButton.disabled = !engine;
  if (engine === "resemble") {
    // This engine is an outside service, so the visitor has to agree first.
    $("#video-consent-row").hidden = false;
    $("#video-limit").textContent = ` Only the first ${seconds} seconds are checked.`;
    note.textContent = "This video leaves your device";
  } else if (engine === "local") {
    note.textContent = "Not sent to any outside service";
  } else {
    note.textContent = "The video detector is not ready yet. This button turns on by itself when it is.";
    // Without server.py there is nothing to wait for.
    if (response?.ok) setTimeout(readVideoStatus, 15000);
  }
}
readVideoStatus();

// One AI part in a real video is a reason for care, not yet an alarm (see detector.py).
function oddPart({ high, parts = {} }) {
  return Object.keys(parts).find((name) => parts[name] >= high);
}

const shownRisk = (data) => Math.max(data.risk, data.parts?.[oddPart(data)] ?? 0);

function videoVerdict(data, asksMoney) {
  const { risk, high, caution } = data;
  const odd = oddPart(data);
  if (risk >= high) {
    return {
      level: "high",
      title: asksMoney ? "Scam alert: likely AI-made and asking for money" : "Likely AI-made",
      next: "Do not pay or share a code because of this video. Contact the person on a number you already know. If you already paid, call 1247 and your bank.",
    };
  }
  if (asksMoney || odd || risk >= caution) {
    return {
      level: "caution",
      title: asksMoney
        ? "Be careful: this video asks for money or a code"
        : odd ? `The ${odd} of this video looks AI-made` : "Some signs of AI",
      next: "Scams also use real videos. Check with the person on a number you already know before you act.",
    };
  }
  return {
    level: "none",
    title: "No strong AI signs found",
    next: "This does not prove the video is real or safe. Face swaps and new AI tools can pass this check.",
  };
}

function scoreRow(name, percent) {
  const row = element("div", "", "score");
  row.append(element("span", name), element("b", percent === null ? "Not checked" : `${percent}%`));
  if (percent !== null) {
    const bar = element("i");
    bar.style.width = `${percent}%`;
    const track = element("div", "", "track");
    track.append(bar);
    row.append(track);
  }
  return row;
}

function showVideoResult(data, asksMoney) {
  const verdict = videoVerdict(data, asksMoney);
  clearResult();

  const heading = element("h2");
  heading.append(icon(LEVELS[verdict.level].icon), verdict.title);
  const total = element("p", "", "risk");
  total.append(element("b", `${shownRisk(data)}%`), element("span", shownRisk(data) > data.risk ? "AI risk score of the highest part" : "AI risk score"));
  resultBox.append(
    heading,
    total,
    ...(data.parts?.start === undefined
      ? [scoreRow("Picture", data.video)]
      : [scoreRow("Picture, start", data.parts.start), scoreRow("Picture, middle", data.video), scoreRow("Picture, end", data.parts.end ?? null)]),
    scoreRow("Voice", data.voice),
    element("p", verdict.next),
    element("p", data.voice === null
        ? "Only the picture was checked, not the voice. The score shows signs of AI, not proof of a scam."
        : "The total is the higher of the two scores. It measures signs of AI, not proof of a scam.", "fine")
  );
  resultBox.dataset.level = verdict.level;
  resultBox.hidden = false;
  visual.dataset.level = verdict.level;
  return verdict.level;
}

videoForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (videoButton.disabled || runningCheck) return;
  const file = $("#video").files[0];
  const problem =
    (!file && ["Choose a video first.", "#video"]) ||
    (!VIDEO_TYPE.test(file.name) && ["Choose an MP4, MOV, WEBM, MKV, AVI or 3GP video.", "#video"]) ||
    (file.size > 50 * 1024 * 1024 && ["Choose a video smaller than 50 MB.", "#video"]) ||
    (!$("#video-consent-row").hidden && !$("#video-consent").checked && ["Tick the box to allow sending this video, then try again.", "#video-consent"]);
  if (problem) {
    showMessage(problem[0]);
    $(problem[1]).focus();
    return;
  }

  const asksMoney = $("#video-money").checked;
  const label = videoButton.querySelector("span");
  showMessage("Checking the video. This takes about a minute or two, so keep this page open.");
  const check = (runningCheck = new AbortController());
  label.textContent = "Checking…";
  videoButton.setAttribute("aria-disabled", "true");
  visual.dataset.paused = "true";
  try {
    const response = await fetch("./api/check-video", {
      method: "POST",
      headers: { "X-Video-Type": file.name.match(VIDEO_TYPE)[0].toLowerCase() },
      body: file,
      signal: check.signal,
    });
    const data = await response.json();
    if (check.signal.aborted) return;
    if (!response.ok) throw new Error(data.error);
    const level = showVideoResult(data, asksMoney);
    remember(file.name, "video", level, shownRisk(data));
  } catch (error) {
    // Leaving the tab cancels the check, so there is nothing to report.
    if (check.signal.aborted) return;
    const known = error instanceof TypeError || error instanceof SyntaxError ? "" : error.message;
    showMessage(known || "The video could not be sent. Check your connection and try again.");
  } finally {
    label.textContent = "Check Video";
    videoButton.removeAttribute("aria-disabled");
    delete visual.dataset.paused;
  }
});

/* ---------- Tabs ---------- */

const tabs = [...document.querySelectorAll('[role="tab"]')];

function selectTab(tab, focus) {
  tabs.forEach((other) => {
    const selected = other === tab;
    other.setAttribute("aria-selected", String(selected));
    other.tabIndex = selected ? 0 : -1;
    $(`#${other.getAttribute("aria-controls")}`).hidden = !selected;
  });
  clearResult();
  if (focus) tab.focus();
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (event) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!move) return;
    event.preventDefault();
    selectTab(tabs[(index + move + tabs.length) % tabs.length], true);
  });
});

// Links on other pages can open one tab, for example the video check.
document.querySelectorAll("[data-tab]").forEach((link) => link.addEventListener("click", () => selectTab($(`#${link.dataset.tab}`))));

// The example messages in the Scam Library. They are not the visitor's own, so they stay out of the history.
document.querySelectorAll("[data-example]").forEach((link) =>
  link.addEventListener("click", () => {
    messageBox.value = link.closest(".trick").querySelector("blockquote").textContent;
    messageBox.dispatchEvent(new Event("input"));
    showResult(analyzeText(messageBox.value));
  })
);

/* ---------- Menu (small screens) ---------- */

const menuButton = $(".menu-btn");
const nav = $("#site-nav");

function setMenu(open) {
  menuButton.setAttribute("aria-expanded", String(open));
  nav.classList.toggle("open", open);
}

menuButton.addEventListener("click", () => setMenu(menuButton.getAttribute("aria-expanded") !== "true"));
nav.addEventListener("click", (event) => event.target.closest("a") && setMenu(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    setMenu(false);
    menuButton.focus();
  }
});

renderHistory();
