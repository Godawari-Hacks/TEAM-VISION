// Watches which site each tab opens and shows the red page when the address has strong scam signs.
// Nothing is sent anywhere: the rules are in rules.js.

// Chrome and Edge start this file alone; Firefox loads rules.js first (see manifest.json).
if (typeof importScripts === "function") importScripts("rules.js");

const api = globalThis.browser ?? globalThis.chrome;
const COLORS = { high: "#be123c", caution: "#b45309" };

const isOn = async () => (await api.storage.local.get({ on: true })).on;
const isAllowed = async (host) => (await api.storage.session.get({ allowed: [] })).allowed.includes(host);

function judge(address) {
  const url = /^https?:/i.test(address || "") ? parseLink(address) : null;
  if (!url || isPrivate(url.hostname)) return null;
  const found = checkLink(url, 0);
  return { host: url.hostname, found, level: levelFor(found) };
}

/* ---------- Opening a page ---------- */

async function guard({ tabId, frameId, url }) {
  if (frameId !== 0) return;
  const verdict = judge(url);
  if (verdict?.level !== "high" || !(await isOn()) || (await isAllowed(verdict.host))) return;
  await api.tabs.update(tabId, { url: api.runtime.getURL(`warning.html?u=${encodeURIComponent(url)}`) }).catch(() => {}); // The tab may be closed already.
}

async function mark({ tabId, frameId, url }) {
  if (frameId !== 0) return;
  const verdict = judge(url);
  const signs = verdict ? verdict.found.reduce((sum, item) => sum + item.weight, 0) : 0;
  // A plain http address alone is too common to mark.
  const show = signs >= 2 && (await isOn());
  try {
    await api.action.setBadgeText({ tabId, text: show ? "!" : "" });
    if (show) await api.action.setBadgeBackgroundColor({ tabId, color: COLORS[verdict.level] });
  } catch {
    // The tab was closed.
  }
}

api.webNavigation.onBeforeNavigate.addListener(guard);
// A link can lead somewhere else on the way, so the final address is checked too.
api.webNavigation.onCommitted.addListener((details) => {
  guard(details);
  mark(details);
});

/* ---------- A page that asks for a password, OTP or PIN ---------- */

async function judgeForm(sender, title) {
  const verdict = judge(sender.url);
  if (!verdict || !(await isOn())) return null;
  const { host, found } = verdict;
  const named = MONEY_BRANDS.find((brand) => brand.title.test(title));
  if (named && !isPublicBody(host) && !found.some((item) => item.brand) && !named.official.some((domain) => isDomain(host, domain))) {
    found.unshift({ weight: 3, text: `The page is called ${named.name}, but this is not an address we know belongs to it` });
  }
  return found.length ? { host, level: levelFor(found), reasons: found.map((item) => item.text) } : null;
}

api.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== api.runtime.id || !sender.tab) return;
  if (message?.type === "form") {
    judgeForm(sender, String(message.title || "").slice(0, 300)).then(reply, () => reply(null));
    return true; // The answer comes later.
  }
  if (message?.type === "close") api.tabs.create({}).then(() => api.tabs.remove(sender.tab.id));
});

/* ---------- Right-click menu ---------- */

api.runtime.onInstalled.addListener(async () => {
  await api.contextMenus.removeAll();
  api.contextMenus.create({ id: "link", title: "Check this link with ScamShield", contexts: ["link"] });
  api.contextMenus.create({ id: "text", title: "Check this text with ScamShield", contexts: ["selection"] });
});

api.contextMenus.onClicked.addListener(async (info) => {
  const text = info.menuItemId === "link" ? info.linkUrl : info.selectionText;
  if (!text) return;
  await api.storage.session.set({ pending: text.slice(0, 5000) });
  api.windows.create({ url: api.runtime.getURL("popup.html?check"), type: "popup", width: 420, height: 620 });
});
