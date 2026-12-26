// Runs on web pages. It only looks for a box that asks for a password, OTP, PIN or card number.
// It never reads what is typed. When there is such a box, background.js decides if a warning is needed.

(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const SECRET = /\b(otp|m-?pin|pin|pin ?code|cvv|cvc|password|passcode)\b|ओटीपी|पासवर्ड/i;
  let asked = "";
  let timer = 0;

  const isSecret = (input) =>
    input.type === "password" ||
    /one-time-code|cc-number|cc-csc/.test(input.autocomplete) ||
    (/^(text|tel|number)$/.test(input.type) &&
      SECRET.test([input.name, input.id, input.placeholder, input.getAttribute("aria-label"), input.labels?.[0]?.textContent].join(" ").replace(/_/g, " ")));

  const isShown = (input) => input.getClientRects().length > 0;

  async function look() {
    timer = 0;
    // Ask again only when the page changed its address or name.
    const key = `${location.href} ${document.title}`;
    if (key === asked || ![...document.querySelectorAll("input")].some((input) => isShown(input) && isSecret(input))) return;
    asked = key;
    try {
      const answer = await api.runtime.sendMessage({ type: "form", title: document.title });
      if (answer) warn(answer);
    } catch {
      observer.disconnect(); // The extension was updated or removed.
    }
  }

  // Set one by one, because a page can forbid <style> but not this.
  const box = (tag, text, style) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    Object.assign(node.style, style);
    return node;
  };

  let bar = null;

  function warn({ host, level, reasons }) {
    bar?.remove();
    bar = document.createElement("div");
    bar.setAttribute("style", "all:initial!important;position:fixed!important;inset:0 0 auto 0!important;z-index:2147483647!important;display:block!important");
    const font = "system-ui, sans-serif";
    const panel = box("div", "", {
      display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 24px", boxSizing: "border-box", padding: "14px 20px",
      background: level === "high" ? "#8f0f2e" : "#7a3b06", color: "#fff", font: `16px/1.45 ${font}`, boxShadow: "0 6px 24px rgba(0,0,0,.35)",
    });
    panel.setAttribute("role", "alert");
    const words = box("div", "", { flex: "1 1 280px", minWidth: "0", overflowWrap: "anywhere" });
    words.append(
      box("strong", "Do not type a password, OTP or PIN here yet.", { display: "block", font: `700 18px/1.35 ${font}` }),
      box("span", `ScamShield found warning signs on ${host}: ${reasons.slice(0, 2).join(". ")}.`),
    );
    const button = { minHeight: "44px", padding: "0 18px", border: "2px solid #fff", borderRadius: "10px", font: `700 16px ${font}`, cursor: "pointer" };
    const leave = box("button", "Close this page", { ...button, background: "#fff", color: "#4c1d06" });
    const hide = box("button", "Hide warning", { ...button, background: "transparent", color: "#fff" });
    leave.addEventListener("click", (event) => event.isTrusted && api.runtime.sendMessage({ type: "close" }));
    hide.addEventListener("click", (event) => event.isTrusted && bar.remove());
    panel.append(words, leave, hide);
    bar.attachShadow({ mode: "closed" }).append(panel);
    document.documentElement.append(bar);
  }

  const observer = new MutationObserver(() => {
    timer ||= setTimeout(look, 400);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["type", "class", "style", "hidden"] });
  look();
})();
