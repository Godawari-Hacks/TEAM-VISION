// Live Threat Telemetry Ticker
const blockedEl = document.getElementById("metric-blocked");
const nodesEl = document.getElementById("metric-nodes");

let blockedCount = 14892041;
let nodeCount = 2418;

setInterval(() => {
  blockedCount += Math.floor(Math.random() * 14) + 3;
  if (blockedEl) blockedEl.textContent = blockedCount.toLocaleString();

  if (Math.random() > 0.6 && nodesEl) {
    nodeCount += Math.random() > 0.5 ? 1 : -1;
    nodesEl.textContent = nodeCount.toLocaleString();
  }
}, 1800);

// 1. Password Strength & Entropy Estimator
const pwInput = document.getElementById("pw-input");
const pwToggle = document.getElementById("pw-toggle");
const pwFill = document.getElementById("pw-meter-fill");
const pwVerdict = document.getElementById("pw-verdict");
const pwCrackTime = document.getElementById("pw-crack-time");

if (pwToggle && pwInput) {
  pwToggle.addEventListener("click", () => {
    const isHidden = pwInput.type === "password";
    pwInput.type = isHidden ? "text" : "password";
    pwToggle.textContent = isHidden ? "Hide" : "Show";
  });
}

function formatCrackTime(seconds) {
  if (seconds < 1) return "Instant";
  if (seconds < 60) return `${Math.round(seconds)} sec`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} hrs`;
  if (seconds < 31536000) return `${Math.round(seconds / 86400)} days`;
  const years = seconds / 31536000;
  if (years < 1e6) return `${Math.round(years).toLocaleString()} yrs`;
  return "Centuries+";
}

if (pwInput) {
  pwInput.addEventListener("input", () => {
    const val = pwInput.value;
    if (!val) {
      pwFill.style.width = "0%";
      pwVerdict.textContent = "Awaiting input";
      pwCrackTime.textContent = "—";
      return;
    }

    let pool = 0;
    if (/[a-z]/.test(val)) pool += 26;
    if (/[A-Z]/.test(val)) pool += 26;
    if (/[0-9]/.test(val)) pool += 10;
    if (/[^a-zA-Z0-9]/.test(val)) pool += 32;

    const entropy = val.length * Math.log2(Math.max(pool, 1));
    // Assume 10^10 guesses/sec offline GPU rig
    const guesses = Math.pow(2, entropy);
    const seconds = guesses / 1e10;

    const pct = Math.min(100, Math.round((entropy / 85) * 100));
    pwFill.style.width = `${pct}%`;

    if (entropy < 36) {
      pwFill.style.background = "#f43f5e";
      pwVerdict.textContent = `Weak (${Math.round(entropy)} bits)`;
    } else if (entropy < 60) {
      pwFill.style.background = "#f59e0b";
      pwVerdict.textContent = `Moderate (${Math.round(entropy)} bits)`;
    } else {
      pwFill.style.background = "#10b981";
      pwVerdict.textContent = `Strong (${Math.round(entropy)} bits)`;
    }
    pwCrackTime.textContent = `Crack est: ${formatCrackTime(seconds)}`;
  });
}

// 2. Suspicious URL Inspector
const urlInput = document.getElementById("url-input");
const urlScanBtn = document.getElementById("url-scan-btn");
const urlResult = document.getElementById("url-result");

function inspectUrl(raw) {
  const value = raw.trim();
  if (!value) {
    urlResult.className = "url-result";
    urlResult.textContent = "Please enter a URL to inspect.";
    return;
  }

  const normalized = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    urlResult.className = "url-result danger";
    urlResult.textContent = "Invalid URL format — malformed links are a common obfuscation tactic.";
    return;
  }

  const flags = [];
  const host = parsed.hostname.toLowerCase();

  if (parsed.protocol === "http:") {
    flags.push("Uses unencrypted HTTP (traffic can be intercepted)");
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    flags.push("Uses raw IP address instead of a domain name");
  }
  if (host.includes("xn--")) {
    flags.push("Contains Punycode (possible IDN homograph spoofing)");
  }
  if (/(paypa1|g00gle|micr0soft|app1e|secure-login|verify-account)/i.test(value)) {
    flags.push("Contains high-risk lookalike or credential-lure keywords");
  }
  if (/\.(tk|ml|ga|cf|gq|zip|mov)$/i.test(host)) {
    flags.push("Uses a high-abuse top-level domain");
  }
  if (parsed.username || value.includes("@")) {
    flags.push("Contains '@' credential/redirect trick");
  }

  if (flags.length === 0) {
    urlResult.className = "url-result safe";
    urlResult.innerHTML = `<strong>Low Risk Indicators:</strong> No obvious phishing patterns detected on <code>${host}</code>. Always verify the sender before signing in.`;
  } else if (flags.length === 1) {
    urlResult.className = "url-result warn";
    urlResult.innerHTML = `<strong>Caution (${flags.length} flag):</strong> ${flags[0]}.`;
  } else {
    urlResult.className = "url-result danger";
    urlResult.innerHTML = `<strong>High Risk (${flags.length} flags):</strong><ul>${flags
      .map((f) => `<li>${f}</li>`)
      .join("")}</ul>`;
  }
}

if (urlScanBtn && urlInput) {
  urlScanBtn.addEventListener("click", () => inspectUrl(urlInput.value));
  urlInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") inspectUrl(urlInput.value);
  });
}

// 3. Digital Safety Hygiene Score
const checks = document.querySelectorAll(".hygiene-check");
const scoreEl = document.getElementById("hygiene-score");
const statusEl = document.getElementById("hygiene-status");

function updateHygiene() {
  const total = checks.length;
  const checked = Array.from(checks).filter((c) => c.checked).length;
  const pct = Math.round((checked / total) * 100);
  if (scoreEl) scoreEl.textContent = `${pct}%`;

  if (!statusEl) return;
  if (pct === 0) {
    statusEl.textContent = "High exposure — enable core protections.";
  } else if (pct < 60) {
    statusEl.textContent = "Baseline coverage — add 2FA & password hygiene.";
  } else if (pct < 100) {
    statusEl.textContent = "Strong posture — almost zero-trust ready.";
  } else {
    statusEl.textContent = "Resilient! Full zero-trust digital safety.";
  }
}

checks.forEach((c) => c.addEventListener("change", updateHygiene));
