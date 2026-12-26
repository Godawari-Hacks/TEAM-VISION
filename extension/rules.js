// ScamShield warning-sign rules, shared by the website (index.html) and the browser extension.
// Everything runs on the person's own device. The rules can miss scams, so nothing here says "safe".

/* ---------- Undoing tricks that hide words from a checker ---------- */

// Characters nobody can see. Scammers put them inside words such as OTP.
const HIDDEN = /[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufe00-\ufe0f\ufeff]/g;

// Letters of other alphabets that look the same as English ones.
const TWINS = new Map([
  ..."аaеeоoрpсcуyхxѕsіiјjӏlԁdԛqԝwһhѵvкkмmтtвbнhАAВBЕEКKМMНHОOРPСCТTХXУYІIЅSЈJӀl".matchAll(/(.)(.)/gu),
  ..."αaεeιiκkνvοoρpτtυuχxΑAΒBΕEΖZΗHΙIΚKΜMΝNΟOΡPΤTΥYΧXıiɑaɡgᴏo".matchAll(/(.)(.)/gu),
].map(([, twin, letter]) => [twin, letter]));

const showHidden = (text) => text.replace(HIDDEN, "").normalize("NFKC");
const readTwins = (text) =>
  text.replace(/[\u0131\u0251\u0261\u0370-\u052f\u1d0f]/g, (letter) => TWINS.get(letter) ?? letter)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
// "esewa[.]top" and "hxxp://" are the same links, written so that a checker does not see them.
const repairLinks = (text) =>
  text.replace(/\bhxxp/gi, "http").replace(/\s?[[({]\s?(?:\.|dot)\s?[\])}]\s?/gi, ".").replace(/\s{1,5}dot\s{1,5}(?=(?:com|net|org|np|xyz|top)\b)/gi, ".");
const readSpelling = (text) =>
  text
    .replace(/\b[o0][\s._*-]?t[\s._*-]?p\b/gi, "OTP")
    .replace(/\bp[\s._*-]?[i1!][\s._*-]?n\b/gi, "PIN")
    .replace(/\bc[\s._*-]?v[\s._*-]?[vc]\b/gi, "CVV")
    .replace(/\bp[a@][s$]{2}[\s._-]?w[o0]rd\b/gi, "password");

const hidesLetters = (text) =>
  /[a-z][\u200b-\u200f\u2060-\u2064\ufeff]+[a-z]|\u202e/i.test(text) ||
  (text.match(/[a-z\u0370-\u052f]{3,}/gi) || []).some((word) => /[a-z]/i.test(word) && /[\u0370-\u052f]/.test(word));

/* ---------- Words ---------- */

const ASK = "(?:share|send|tell|give|enter|confirm|provide|submit|forward|type|read out|reply with)";
const SECRET =
  "(?:otp|pin|password|passcode|cvv|mpin|(?<!\\b(?:source|promo|zip|postal|post|dress|building|area|country|qr|coupon|discount|door|gate|bar|colou?r|swift|branch) )code)";
const AND = "(?:\\s*(?:,|/|\\bor\\b|\\band\\b|\\bnor\\b)\\s*)+";
// "Never share your OTP" is good advice, so it is taken out before looking for someone who asks for it.
// "Don't tell anyone, just send the OTP" stays in: a second request ends the match.
const ADVICE = new RegExp(
  `\\b(?:not|never|don['’]?t|cannot|avoid|without)\\s+(?:(?:ever|ask(?:s|ed|ing)?|you|to|for|need|have|required|please)\\s+){0,5}${ASK}(?:ing)?\\b(?:${AND}${ASK}\\b)*` +
    `(?:(?!\\b(?:just|but|only|instead|${ASK.slice(3, -1)})\\b)[^.!?;\\n]){0,60}?\\b${SECRET}s?\\b(?:${AND}(?:your\\s+)?${SECRET}s?\\b)*`,
  "gi"
);
const NEPALI = "\\u0900-\\u097f";

const TEXT_RULES = [
  {
    sign: "code",
    weight: 4,
    reason: "Asks you to share an OTP, PIN, password or code",
    test: [
      new RegExp(`\\b${ASK}\\b[^.!?\\n]{0,40}\\b${SECRET}s?\\b`, "i"),
      new RegExp(`\\b${SECRET}\\b[^\\n]{0,60}(?<!\\b(?:not|never|don['’]?t)\\s(?:ever\\s)?)\\b(?:(?:share|send|forward|give)\\s(?:(?:it|that|this|them|the code)\\s)?|(?:tell|read)\\s(?:it|that|this|them|the code)\\s)(?:back\\s)?(?:(?:to|with)\\s)?(?:me|us)\\b(?!\\s(?:if|about|how|when|what|your|a|an)\\b)`, "i"),
      /\bwhat(?:['’]?s| is| was) (?:the|your) (?:otp|cvv|mpin|password|verification code)\b|\bwhat(?:['’]?s| is) your pin\b|\b(?:i|we) (?:need|want) (?:the|your) (?:otp|pin|cvv|password|verification code)\b/i,
      // Nepali in English letters. "nabhannuhos" (do not tell) does not match "bhannu".
      /\b(?:otp|pin|password|cvv|code)\b(?![^.!?\n]{0,80}\b(?:kasailai|hu(?:n)?daina|hunna)\b(?![^.!?\n]{0,80}\bmalai\b))[^.!?\n]{0,30}\b(?:pathau|pathai|bhann?u|bhanid|bhana\b|dinu|didinu|deu\b|sunau|share gar)/i,
      new RegExp(`(?<![${NEPALI}])(?:ओटीपी|पिन|पासवर्ड|कोड)(?![^।.!?\\n]{0,80}(?:हुँदैन|हुन्न))[^।.!?\\n]{0,30}(?<!न)(?:पठाउ|पठाइ|दिनु|भन्नु|भनिदि|सेयर गर्नु)`),
    ],
  },
  {
    sign: "prize",
    weight: 3,
    reason: "Promises a prize, lottery or free gift",
    test: /\b(you(?:'ve| have)? won|winner|lottery|lucky draw|jackpot|giveaway|claim your|free (iphone|gift|recharge|data))\b|\b(chittha|jitnu ?bha(yo|eko)|inaam|puraskar)\b|इनाम|चिट्ठा|पुरस्कार|जित्नुभ/i,
  },
  {
    weight: 1,
    reason: "Pushes you to act in a hurry",
    test: /\b(urgent(ly)?|immediately|act now|right now|last chance|expires? (today|soon)|within \d+ ?(hours?|minutes?|hrs?|mins?))\b|\b(turunta?i?|ahile nai|jhatt?ai)\b|तुरुन्त|अहिले नै/i,
  },
  {
    weight: 3,
    reason: "Threatens to block or suspend an account, or demands a KYC update",
    test: /\b(account|wallet|card|sim|esewa|khalti)\b[^.!?\n]{0,40}\b(block(ed)?|suspend(ed)?|deactivat(ed|e)|locked|closed|frozen|restricted|terminated|on hold)\b|\bkyc\b[^.!?\n]{0,40}\b(update|verify|expired?|pending)\b|\b(update|verify)\b[^.!?\n]{0,30}\bkyc\b|\b(khata|account|sim|esewa|khalti)\b[^.!?\n]{0,25}\bband(a|ha)? (hun|gar|bha)|(खाता|सिम|कार्ड)[^।\n]{0,15}(बन्द|ब्लक)/i,
  },
  {
    weight: 3,
    reason: "Asks you to send money or pay a fee",
    test: /\b(send|transfer|deposit|pay)\b[^.!?\n]{0,30}(\brs\b|\bnpr\b|रु|\$|₹|\bmoney\b|\bamount\b|\bfee\b|\bcharge\b)|\b(registration|processing|delivery|customs|clearance|training) (fee|charge)\b|\b(paisa|rakam|rupaiya|rs\.? ?[\d,]+)\b[^.!?\n]{0,25}\b(pathaunu|pathaidi|pathau\b|haldinu|halnu|tirnu|jamma gar)|(पैसा|रकम|शुल्क|रुपैयाँ|रु)[^।\n]{0,25}(?<!न)(पठाउनु|पठाइदि|तिर्नु|हाल्नु|जम्मा गर्नु)/i,
  },
  {
    weight: 2,
    reason: "Offers easy money or work from home",
    test: /\b(earn|income|salary)\b[^.!?\n]{0,30}\b(per day|a day|every day|daily|from home|weekly)\b|\bwork from home\b|\bpart[- ]time job\b|\blike (and|&|youtube|videos?|posts?)\b[^.!?\n]{0,40}\bearn\b/i,
  },
  {
    weight: 2,
    reason: "Sounds like a relative or friend asking for secret or urgent help",
    test: /\b(i(?:'m| am) in (trouble|hospital|jail)|this is my new number|don'?t tell (anyone|mum|mom|dad))\b/i,
  },
  {
    weight: 4,
    reason: "Asks you to install an app that lets someone else control your phone or computer",
    test: /\b(install|download|open|start|run|use)\b[^.!?\n]{0,30}\b(any ?desk|team ?viewer|rust ?desk|quick ?support|ultra ?viewer|air ?droid)\b/i,
  },
  {
    weight: 4,
    reason: "Asks you to dial a code that sends your calls and OTPs to another phone",
    test: /\*{1,2}(21|61|62|67|002|004|401)\*\+?\d{5,}/,
  },
  {
    weight: 4,
    reason: "Threatens to share private photos or videos. This is blackmail: do not pay",
    test: [
      /\b(video|photo|picture|pic|clip|nude)s?\b[^\n]{0,80}\b(go|make|made|goes|going) (it |them |you )?viral\b|\bleak\b[^.!?\n]{0,30}\byour?\b[^.!?\n]{0,30}\b(video|photo|picture|nude)s?\b/i,
      // Friends share photos too, so sharing counts only next to a condition such as "or" or "unless".
      /\b(have|got|recorded|hacked)\b[^\n]{0,30}\byour?\b[^\n]{0,100}\b(pay|unless|otherwise|or (i|we)|if you (do not|don['’]?t))\b[^\n]{0,60}\b(leak|upload|post|send|share|publish)\b/i,
      /\b(have|got|recorded|hacked)\b[^\n]{0,30}\byour?\b[^\n]{0,30}\b(video|photo|picture|pic|clip|nude|camera)s?\b[^\n]{0,60}\b(leak|upload|post|send|share|publish)\b[^\n]{0,80}\b(pay|unless|otherwise|if you (do not|don['’]?t))\b/i,
    ],
  },
  {
    weight: 3,
    reason: "Pretends to be the police, a court or customs and threatens you",
    test: /\bdigital arrest\b|\byou(?:['’]ll| will| are going to)? (?:be arrested|go to jail|face (?:arrest|legal action))\b|\b(arrest warrant|police case|court case|fir)\b[^.!?\n]{0,40}\b(against you|in your name)\b|\b(warrant|complaint)\b[^.!?\n]{0,20}\bagainst you\b/i,
  },
  {
    weight: 4,
    reason: "Promises profit that no honest investment can promise",
    test: /\b(double|triple) your (money|investment|deposit|amount)\b|\bguaranteed? (profit|income|earnings)\b|\b\d+ ?% (profit|returns?)?\s?(daily|per day|a day|every day|weekly|per week)\b/i,
  },
  {
    weight: 3,
    reason: "Asks you to scan a QR code to receive money. Scanning is for paying, not for receiving",
    test: /\bscan\b[^.!?\n]{0,40}\bqr\b[^.!?\n]{0,60}\b(receive|refund|get|claim|collect|reward|prize|cash ?back)\b|\b(receive|refund|claim|collect)\b[^.!?\n]{0,60}\bscan\b[^.!?\n]{0,30}\bqr\b/i,
  },
  {
    weight: 3,
    reason: "Asks for gift cards or recharge cards as payment",
    test: /\b(buy|purchase|send|get|pay)\b[^.!?\n]{0,40}\b((google play|itunes|steam|apple|amazon|gift|recharge) (gift )?cards?)\b/i,
  },
  {
    weight: 2,
    reason: "Says money was sent to you by mistake and wants it back",
    test: /\b(sent|transferred|deposited)\b[^\n]{0,50}\b(by mistake|accidentally|wrongly|wrong number)\b[^\n]{0,80}\b(return|send|refund|back)\b|\bgalti ?le\b[^\n]{0,40}\b(paisa|rs|rakam)\b[^\n]{0,60}\b(firta|pathau)/i,
  },
  {
    weight: 2,
    reason: "Offers a loan that is too easy",
    test: /\b(instant|quick|easy|pre-?approved)\b[^.!?\n]{0,15}\bloan\b|\bloan\b[^.!?\n]{0,30}\b(without (any )?(documents?|collateral|papers?)|no (documents?|collateral))\b/i,
  },
  {
    weight: 2,
    reason: "Moves a job or investment offer to a private chat group",
    test: /\b(job|earn|invest(ment)?|trading|crypto|profit)\b[^\n]{0,120}(\bt\.me\/|\bwa\.me\/|\bchat\.whatsapp\.com\/|\b(telegram|whatsapp) (group|channel)\b)/i,
  },
  {
    weight: 3,
    reason: "Sends an app file (.apk) instead of the official app store",
    test: /\b\w[\w-]{0,60}\.(apk|xapk)\b/i,
  },
  {
    weight: 5,
    reason: "Hides program code inside a link",
    test: /\b(java|vb)script:\S|\bdata:text\/html/i,
  },
];

/* ---------- Links ---------- */

// These endings are also everyday words ("today.click here"), so without http or www they count only
// when something else about the address is wrong.
const WORD_ENDING = "click|shop|online|site|live|store|fun|club|win|loan|app|dev|link|life|world|today|vip|buzz|help|support|cc|me|icu|cyou|sbs|cfd|bond|space|website|pro|biz|rest|lol|monster|su|ru|cn|pw|ws|gd|to|gl|sh|zip|mov";
const LINK_PATTERN = new RegExp(
  `\\bhttps?://[^\\s<>"')]+|\\bwww\\.[^\\s<>"')]+|(?<![@\\p{L}\\p{N}.-])[\\p{L}\\p{N}-]+(?:\\.[\\p{L}\\p{N}-]+)*\\.(?:com|net|org|np|in|info|xyz|top|tk|ml|ga|cf|gq|ly|co|io|${WORD_ENDING})(?![\\p{L}\\p{N}-])(?::\\d{2,5})?(?:/[^\\s<>"')]*)?`,
  "giu"
);

// Payment brands that scammers copy most in Nepal. "match" is looked for in the address,
// "title" in the name of the page. Only confirmed official addresses are listed.
const START = "(?:^|[.-])(?:my|np|nepal|get|app|login|secure|win)?";
const MONEY_BRANDS = [
  { name: "eSewa", match: new RegExp(`${START}e-?sewa`), title: /\be-?sewa\b/i, official: ["esewa.com.np"] },
  { name: "Khalti", match: /khalti/, title: /\bkhalti\b/i, official: ["khalti.com"] },
  { name: "IME Pay", match: new RegExp(`${START}ime-?pay`), title: /\bime ?pay\b/i, official: ["imepay.com.np", "khalti.com"] },
  { name: "Fonepay", match: /fone-?pay/, title: /\bfonepay\b/i, official: ["fonepay.com"] },
  { name: "connectIPS", match: /connect-?ips/, title: /\bconnect ?ips\b/i, official: ["connectips.com", "nchl.com.np"] },
  { name: "Nabil Bank", match: /nabil-?bank/, title: /\bnabil bank\b/i, official: ["nabilbank.com", "nabilbank.com.np"] },
  { name: "NIC Asia Bank", match: /nic-?asia/, title: /\bnic asia\b/i, official: ["nicasiabank.com"] },
  { name: "Global IME Bank", match: /global-?ime/, title: /\bglobal ime\b/i, official: ["globalimebank.com"] },
];

// Common words in many honest addresses, so these count only next to a word such as "login".
const WORLD_BRANDS = {
  facebook: "Facebook", instagram: "Instagram", whatsapp: "WhatsApp", google: "Google", gmail: "Gmail",
  paypal: "PayPal", microsoft: "Microsoft", apple: "Apple", icloud: "iCloud", amazon: "Amazon", netflix: "Netflix",
};
const BAIT = /log-?in|sign-?in|verif|reward|bonus|prize|gift|offer|claim|winner|lucky|lottery|cash-?back|kyc|secure|security|unlock|recover|update|support|free|refund|wallet|account/;
const BAITS = new RegExp(BAIT.source, "g");
const CHEAP_ENDING = /\.(xyz|top|tk|ml|ga|cf|gq|click|icu|shop|online|site|live|vip|buzz|cyou|sbs|cfd|bond|club|win|loan|info|store|fun|space|website|lol|rest|monster|pw|cc)$/;

// One wrong letter in these names is enough for a fake ("khalty", "faceboook").
const SPELLED = {
  khalti: "Khalti", fonepay: "Fonepay", connectips: "connectIPS", nabilbank: "Nabil Bank", nicasiabank: "NIC Asia Bank",
  globalimebank: "Global IME Bank", facebook: "Facebook", instagram: "Instagram", whatsapp: "WhatsApp", google: "Google",
  paypal: "PayPal", microsoft: "Microsoft", amazon: "Amazon", netflix: "Netflix",
};
const REAL_NAMES = new Set(["onepay", "paypay", "googles", "amazone", "amazons"]); // Honest names that are one letter away.

const SHORTENERS = [
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "rb.gy", "cutt.ly", "is.gd", "v.gd", "tiny.cc", "shorturl.at", "t.ly", "ow.ly",
  "buff.ly", "rebrand.ly", "s.id", "bl.ink", "short.io", "shorturl.asia", "urlz.fr", "surl.li", "clck.ru", "adf.ly", "tr.ee",
];
// Anyone can open a free page here in minutes, so a bank or wallet name on one is a fake.
const FREE_PAGES = [
  "weebly.com", "wixsite.com", "netlify.app", "vercel.app", "pages.dev", "workers.dev", "web.app", "firebaseapp.com", "github.io",
  "blogspot.com", "wordpress.com", "000webhostapp.com", "glitch.me", "herokuapp.com", "onrender.com", "replit.app", "webflow.io",
  "godaddysites.com", "square.site", "framer.app", "framer.website", "carrd.co", "lovable.app", "surge.sh", "r2.dev",
  "strikingly.com", "jimdosite.com", "sites.google.com", "ngrok-free.app", "ngrok.io", "trycloudflare.com",
];

const isDomain = (host, domain) => host === domain || host.endsWith(`.${domain}`);
const isPublicBody = (host) => /\.(gov|edu|mil)(\.[a-z]{2})?$/.test(host);
const isPrivate = (host) =>
  /^localhost$|\.(localhost|local|lan|home\.arpa)$|^\[(::1?\]|f[cd]|fe[89ab])/.test(host) ||
  (/^\d+(\.\d+){3}$/.test(host) && /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(host));

// Browsers write foreign letters in an address as "xn--...". This turns them back (RFC 3492).
function readForeign(label) {
  if (!label.startsWith("xn--")) return label;
  const code = label.slice(4);
  const cut = code.lastIndexOf("-");
  const out = cut > 0 ? [...code.slice(0, cut)] : [];
  let n = 128, i = 0, bias = 72;
  for (let at = cut > 0 ? cut + 1 : 0; at < code.length; ) {
    const before = i;
    for (let weight = 1, k = 36; ; k += 36) {
      const digit = "abcdefghijklmnopqrstuvwxyz0123456789".indexOf(code[at++]);
      if (digit < 0) return label;
      i += digit * weight;
      const limit = Math.min(26, Math.max(1, k - bias));
      if (digit < limit) break;
      weight *= 36 - limit;
    }
    const size = out.length + 1;
    let delta = Math.floor((i - before) / (before ? 2 : 700));
    delta += Math.floor(delta / size);
    for (bias = 0; delta > 455; bias += 36) delta = Math.floor(delta / 35);
    bias += Math.floor((36 * delta) / (delta + 38));
    n += Math.floor(i / size);
    i %= size;
    if (n > 0x10ffff) return label;
    out.splice(i++, 0, String.fromCodePoint(n));
  }
  return out.join("");
}
const readHost = (host) => host.split(".").map(readForeign).join(".");

// "paypa1" and "g00gle": digits that stand in for letters.
const readDigits = (host) => {
  const base = host.replace(/0/g, "o").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s");
  return [base.replace(/1/g, "l"), base.replace(/1/g, "i")];
};

// The part of an address that its owner chose: "khalti" in web.khalti.com and "nic" in www.nic.com.np.
function ownName(host) {
  const parts = host.split(".");
  const double = parts.length > 2 && parts.at(-1).length === 2 && /^(com?|net|org|gov|edu|ac|ne|or|info|name|mil)$/.test(parts.at(-2));
  return parts.at(double ? -3 : -2) || "";
}

// True when two words differ by one added, missing, changed or swapped letter.
function nearly(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

const WORLD = Object.entries(WORLD_BRANDS).map(([word, name]) => ({
  word, name, official: new RegExp(`(^|\\.)${word}(\\.com?)?(\\.[a-z]{2})?$`),
}));

function findBrand(host) {
  if (isPublicBody(host)) return null;
  const plain = readTwins(readHost(host)).toLowerCase();
  const readings = [host, ...new Set([plain, ...readDigits(plain)])];
  for (const brand of MONEY_BRANDS) {
    if (brand.official.some((domain) => isDomain(host, domain))) return null;
    const hit = readings.findIndex((text) => brand.match.test(text));
    if (hit >= 0) return { ...brand, swapped: hit > 0, bait: BAIT.test(host) || CHEAP_ENDING.test(host) };
  }
  for (const { word, name, official } of WORLD) {
    if (official.test(host)) return null;
    const hit = readings.findIndex((text) => text.split(/[.-]/).includes(word));
    if (hit > 0 || (hit === 0 && BAIT.test(host))) return { name, swapped: hit > 0, bait: true };
  }
  return null;
}

function findMisspelling(host) {
  if (isPublicBody(host)) return null;
  const words = ownName(readTwins(readHost(host)).toLowerCase()).split("-").filter((word) => !REAL_NAMES.has(word));
  const hit = Object.keys(SPELLED).find((name) => words.some((word) => nearly(word, name)));
  return hit ? SPELLED[hit] : words.some((word) => word.length === 5 && nearly(word, "esewa")) ? "eSewa" : null;
}

// Wallet or bank name used as a folder: some-site.com/esewa/login.php
const brandInPath = (path) =>
  MONEY_BRANDS.find((brand) => path.toLowerCase().split(/[/_.-]/).some((part) => brand.match.test(part)));

const scoreOf = (found) => found.reduce((sum, item) => sum + item.weight, 0);

// Addresses inside an address, as in google.com/url?q=https://...
function innerLinks(url) {
  return [...url.searchParams.values(), url.hash.slice(1)]
    .map((value) => (/^https?%3a/i.test(value) ? value.replace(/%3a/gi, ":").replace(/%2f/gi, "/") : value))
    .filter((value) => /^(https?:)?\/\/[^/]/i.test(value))
    .map((value) => parseLink(value.replace(/^\/\//, "https://")))
    .filter(Boolean)
    .slice(0, 5);
}

// "depth" is how many addresses inside addresses to open. The extension uses 0: it sees every step by itself.
function checkLink(url, depth = 2) {
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const shown = readHost(host);
  const found = [];
  const add = (weight, text, more) => found.push({ sign: "link", weight, text, reason: `${text} (${host})`, ...more });

  if (url.protocol === "http:") add(1, "The link is not encrypted (http)");
  if (/^\d{1,3}(\.\d{1,3}){3}$|^\[/.test(host)) add(3, "The link uses a number address instead of a name");
  // English letters mixed with others is the usual trick, and so is a name written only in twins of
  // English letters. A fully Nepali address is normal.
  const twins = shown.split(".").some((label) => /[\u0370-\u052f]/.test(label) && (/[a-z]/.test(label) || /^[a-z0-9-]+$/.test(readTwins(label))));
  const oddMix = shown.split(".").some((label) => /[a-z]/.test(label) && /[^\u0000-\u024f]/.test(label));
  if (twins || oddMix) add(3, "The link mixes English letters with look-alike letters");
  if (url.username) add(/\.|%2e/i.test(url.username) ? 5 : 3, "The link hides its real address behind an @ sign");
  if (/secure-login|verify-account/.test(host)) add(3, "The address imitates a login page");
  if (url.port) add(2, "The link uses an unusual door number (port), which real banks and shops do not");

  const brand = findBrand(host);
  const free = FREE_PAGES.some((domain) => isDomain(host, domain));
  const copied = MONEY_BRANDS.find(({ official }) =>
    official.some((domain) => !isDomain(host, domain) && new RegExp(`(^|[.-])(${domain.replace(/\./g, "[.-]")}[.-].*\\.|${domain.replace(/\./g, "-")}[.-])`).test(host)));
  if (copied) add(5, `The address puts the real ${copied.name} address inside another one`, { brand: copied });
  else if (brand?.swapped) add(5, `The address uses numbers or look-alike letters to copy ${brand.name}`, { brand });
  else if (brand && free) add(5, `The address copies the name ${brand.name} on a free page that anyone can make`, { brand });
  else if (brand?.bait) add(5, `The address copies the name ${brand.name} but is not its official site`, { brand });
  else if (brand) add(3, `The address mentions ${brand.name} but is not a site we know belongs to it`, { brand });
  else {
    const near = findMisspelling(host);
    if (near) add(BAIT.test(host) || CHEAP_ENDING.test(host) ? 5 : 3, `The address is one letter away from ${near}. Check the spelling`);
  }

  if (!isPublicBody(host)) {
    if (/(^|[.-])gov[.-]np([.-]|$)/.test(host)) add(5, "The address imitates a government website");
    else if (/nepal-?police|cyber-?bureau/.test(host)) add(3, "The address names the police but is not a government website");
  }

  if (!brand && !MONEY_BRANDS.some(({ official }) => official.some((domain) => isDomain(host, domain)))) {
    const named = brandInPath(url.pathname);
    if (named && free) add(5, `A free page that anyone can make uses the name ${named.name}`, { brand: named });
    else if (named && url.pathname.split("/").some((part) => /^(log-?in|sign-?in|verify|verification|kyc)(\.\w+)?$/i.test(part))) {
      add(3, `A login page for ${named.name} on a website that is not ${named.name}`, { brand: named });
    }
  }

  const file = /\.([a-z0-9]{2,5})\.(exe|scr|bat|cmd|com|apk|msi|js|vbs)$/i.test(url.pathname) && /\.(pdf|docx?|xlsx?|jpe?g|png|mp4|txt)\.\w+$/i.test(url.pathname);
  if (file) add(4, "The link downloads a program that pretends to be a document");
  else if (/\.(apk|xapk|apks)$/i.test(url.pathname)) add(3, "The link downloads an app outside the official app store");
  else if (/\.(exe|scr|msi|bat|cmd|vbs|ps1|hta|jar|lnk|iso|dmg)$/i.test(url.pathname)) add(2, "The link downloads a program");

  if (SHORTENERS.some((domain) => isDomain(host, domain))) add(2, "A shortened link hides where it goes");
  if (/\.(tk|ml|ga|cf|gq|zip|mov|top)$/.test(host)) add(2, "The address ending is often used by scammers");
  if (!brand && CHEAP_ENDING.test(host) && new Set(host.match(BAITS)).size >= 2) {
    add(3, "The address is built from words such as verify, secure or reward");
  }
  if ((host.replace(/xn--/g, "").match(/-/g) || []).length >= 3 || (!host.startsWith("[") && host.split(".").length >= 5)) {
    add(1, "The address is unusually long or full of dashes");
  }

  if (depth > 0) {
    const inner = innerLinks(url)
      .map((next) => ({ next, signs: checkLink(next, depth - 1) }))
      .sort((a, b) => scoreOf(b.signs) - scoreOf(a.signs))[0];
    const score = inner ? scoreOf(inner.signs) : 0;
    if (score > 1) {
      const text = `The link sends you on to ${inner.next.hostname}. ${inner.signs[0].text}`;
      found.push({ sign: "link", weight: Math.min(score, 5), text, reason: text });
    }
  }
  return found.sort((a, b) => b.weight - a.weight); // The strongest reason comes first.
}

function parseLink(raw) {
  const value = repairLinks(showHidden(raw)).trim().replace(/[.,;:!?।]+$/, "");
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (!/^https?:$/.test(url.protocol) || !/[.:]/.test(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

// Links that run code or open something on the device itself. No honest message needs them.
function checkOddLink(raw) {
  const kind = showHidden(raw).trim().replace(/[\t\n\r]/g, "").match(/^(javascript|vbscript|data|file|blob|intent|ms-[a-z-]+):/i)?.[1];
  if (!kind) return null;
  const text = "This is not a website address. It can run code or open something on your device";
  return [{ sign: "link", weight: 5, text, reason: text }];
}

function findLinks(text) {
  const links = new Map();
  for (const [raw] of repairLinks(showHidden(text)).matchAll(LINK_PATTERN)) {
    const url = parseLink(raw);
    if (!url || links.has(url.href)) continue;
    const bare = !/^(https?:|www\.)/i.test(raw) && !raw.includes("/");
    if (bare && new RegExp(`\\.(${WORD_ENDING}|in)$`).test(url.hostname) && checkLink(url).every((item) => item.weight < 3)) continue;
    links.set(url.href, url);
  }
  return [...links.values()];
}

// Every link is checked, and the worst one counts, so harmless links cannot hide a bad one
// and many small signs from different links do not add up to a false alarm.
function checkLinks(urls) {
  const all = urls.map((url) => checkLink(url)).filter((found) => found.length).sort((a, b) => scoreOf(b) - scoreOf(a));
  return all.filter((found, index) => index === 0 || levelFor(found) === "high").slice(0, 5).flat();
}

function analyzeText(text) {
  // Pictures of words in other alphabets are read as English only here: a link keeps its real letters.
  const words = readSpelling(readTwins(showHidden(text)));
  const asking = words.replace(ADVICE, " ");
  const found = TEXT_RULES.filter((rule) => {
    const source = rule.sign === "code" ? asking : words;
    return [rule.test].flat().some((test) => test.test(source));
  });
  if (hidesLetters(text)) {
    found.push({ weight: 2, reason: "Hides letters inside words, a trick to get past scam checkers" });
  }
  return [...found, ...checkLinks(findLinks(text))];
}

function levelFor(found) {
  const score = scoreOf(found);
  if (score >= 4) return "high";
  return score > 0 ? "caution" : "none";
}

const LEVELS = {
  high: {
    title: "High risk",
    short: "High risk",
    icon: "warning-circle-fill",
    next: "Do not reply, click or pay. If you already did, call 1247 and your bank.",
  },
  caution: {
    title: "Be careful",
    short: "Caution",
    icon: "warning-fill",
    next: "Check with the sender using a number or website you already know.",
  },
  none: {
    title: "No warning signs found",
    short: "No signs",
    icon: "info-fill",
    next: "This does not prove it is safe. If it asks for money or a code, check another way first.",
  },
};
