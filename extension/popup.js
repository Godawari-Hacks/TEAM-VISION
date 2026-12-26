// The toolbar window. With ?check it is the small window opened from the right-click menu.

const api = globalThis.browser ?? globalThis.chrome;
const get = (id) => document.getElementById(id);
const isCheckWindow = location.search === "?check";
const SITE_NEXT = {
  high: "Close this page. If you typed a password, OTP or PIN, call 1247 and your bank.",
  caution: "Read the address letter by letter before you type a password, OTP or PIN.",
  none: "This does not prove it is safe. Still read the address before you type a password.",
};

function show(box, level, title, reasons, next) {
  const heading = document.createElement("h3");
  heading.textContent = title;
  const list = document.createElement("ul");
  [...new Set(reasons)].forEach((reason) => {
    const line = document.createElement("li");
    line.textContent = reason;
    list.append(line);
  });
  const advice = document.createElement("p");
  advice.textContent = next;
  box.dataset.level = level;
  box.replaceChildren(heading, ...(reasons.length ? [list] : []), advice);
}

function checkText(text) {
  if (!text.trim()) {
    show(get("result"), "none", "Nothing to check yet", [], "Paste a message or a link first.");
    get("text").focus();
    return;
  }
  // A lone address is read as a link even when its ending is not in LINK_PATTERN.
  const link = /\s/.test(text.trim()) ? null : parseLink(text);
  const found = checkOddLink(text) || (link ? checkLink(link) : analyzeText(text));
  const level = levelFor(found);
  show(get("result"), level, LEVELS[level].title, found.map((item) => item.reason), LEVELS[level].next);
}

async function showSite() {
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  const box = get("site-result");
  const url = /^https?:/.test(tab?.url || "") ? parseLink(tab.url) : null;
  if (!url || isPrivate(url.hostname)) {
    show(box, "none", "Not a public website", [], "There is nothing to check on this page.");
    return;
  }
  const found = checkLink(url);
  const level = levelFor(found);
  get("site-title").textContent = url.hostname;
  show(box, level, LEVELS[level].title, found.map((item) => item.text), SITE_NEXT[level]);
}

function showSwitch(on) {
  get("on").checked = on;
  get("switch-text").textContent = on ? "Protection on" : "Protection off";
}

get("on").addEventListener("change", async (event) => {
  await api.storage.local.set({ on: event.target.checked });
  showSwitch(event.target.checked);
});

get("check").addEventListener("submit", (event) => {
  event.preventDefault();
  checkText(get("text").value);
});

api.storage.local.get({ on: true }).then(({ on }) => showSwitch(on));

if (isCheckWindow) {
  get("site").hidden = true;
  api.storage.session.get({ pending: "" }).then(async ({ pending }) => {
    await api.storage.session.remove("pending");
    get("text").value = pending;
    checkText(pending);
  });
} else {
  showSite();
}
