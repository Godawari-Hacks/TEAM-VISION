// File tab: reads .txt and .eml files on the visitor's own device. Email programs pack the words in several ways,
// so the message is unpacked first; otherwise a scam packed as base64 would look like harmless letters.
import { HIDDEN, MONEY_BRANDS, analyzeText, checkOddLink, isDomain, ownName, parseLink, readTwins, showHidden } from "./rules";

export const readEmail = (() => {
  const DANGEROUS = /\.(exe|scr|bat|cmd|com|pif|msi|js|jse|vbs|vbe|wsf|hta|ps1|jar|lnk|iso|img|apk|xapk|reg|chm|docm|xlsm|pptm)$/i;
  const PAGE = /\.(html?|shtml|svg)$/i;
  const FREE_MAIL = /@(gmail|yahoo|outlook|hotmail|proton|protonmail|mail|gmx|yandex|aol|icloud)\./i;
  const DEEPEST = 8; // Parts inside parts. Honest emails need two or three.
  const MOST_PARTS = 100;

  const toBytes = (text) => Uint8Array.from(text, (letter) => letter.charCodeAt(0) & 255);

  function decode(bytes, charset) {
    try {
      return new TextDecoder(charset || "utf-8").decode(bytes);
    } catch {
      return new TextDecoder().decode(bytes); // A made-up alphabet name.
    }
  }

  function fromBase64(text) {
    const clean = text.replace(/[^A-Za-z0-9+/]/g, "");
    try {
      return toBytes(atob(clean.slice(0, clean.length - (clean.length % 4 === 1 ? 1 : 0))));
    } catch {
      return new Uint8Array();
    }
  }

  const fromQuoted = (text) =>
    toBytes(text.replace(/=\r?\n/g, "").replace(/=([0-9a-f]{2})/gi, (_, code) => String.fromCharCode(parseInt(code, 16))));

  // Headers such as "=?utf-8?B?...?=".
  const decodeHeader = (text) =>
    text
      .replace(/\?=\s+=\?/g, "?==?")
      .replace(/=\?([^?]{1,40})\?([bq])\?([^?]*)\?=/gi, (_, charset, kind, value) =>
        decode(/b/i.test(kind) ? fromBase64(value) : fromQuoted(value.replace(/_/g, " ")), charset)
      );

  function split(raw) {
    const cut = raw.search(/\r?\n\r?\n/);
    const top = (cut < 0 ? raw : raw.slice(0, cut)).replace(/\r?\n[ \t]+/g, " ");
    const headers = {};
    for (const line of top.split(/\r?\n/)) {
      const at = line.indexOf(":");
      if (at > 0) headers[line.slice(0, at).trim().toLowerCase()] ??= line.slice(at + 1).trim();
    }
    return { headers, body: cut < 0 ? "" : raw.slice(cut).replace(/^(\r?\n){2}/, "") };
  }

  const option = (header, name) => header.match(new RegExp(`\\b${name}\\*?=(?:"([^"]*)"|([^;\\s]+))`, "i"))?.slice(1).find(Boolean) || "";

  function readPage(html, email) {
    // A page made this way is never shown, so nothing in it loads or runs.
    const page = new DOMParser().parseFromString(html, "text/html");
    if (page.querySelector("input[type=password]")) {
      email.found.push({ weight: 4, reason: "The email has its own password box. Real companies never do this" });
    }
    for (const link of page.querySelectorAll("a[href], area[href], form[action]")) {
      const address = link.getAttribute("href") ?? link.getAttribute("action");
      const odd = checkOddLink(address);
      if (odd) email.found.push(...odd);
      const real = /^\s*(https?:|\/\/)/i.test(address) && parseLink(address.trim().replace(/^\/\//, "https://"));
      if (!real) continue;
      email.links.push(real.href);
      const words = link.textContent.trim();
      const shown = words.length < 300 && !/\s/.test(words) && /^(https?:\/\/|www\.)|\.(com|np|net|org)\b/i.test(words) && !words.includes("@") && parseLink(words);
      if (shown && ownSite(shown.hostname) !== ownSite(real.hostname)) {
        email.found.push({ sign: "link", weight: 4, reason: `A link says ${shown.hostname} but opens ${real.hostname}` });
      }
    }
    page.querySelectorAll("script, style, title").forEach((node) => node.remove());
    page.querySelectorAll("br, p, div, li, tr, h1, h2, h3").forEach((node) => node.append("\n"));
    return page.body?.textContent || "";
  }

  const ownSite = (host) => host.slice(host.lastIndexOf(ownName(host)));

  function readPart(raw, email, depth) {
    if (depth > DEEPEST || ++email.parts > MOST_PARTS) {
      email.cut = true;
      return;
    }
    const { headers, body } = split(raw);
    const type = headers["content-type"] || "text/plain";
    if (depth === 0) email.headers = headers;

    const edge = /^multipart\//i.test(type) && option(type, "boundary");
    if (edge) {
      for (const part of `\n${body}`.split(`\n--${edge}`).slice(1)) {
        if (part.startsWith("--")) break;
        readPart(part.replace(/^[ \t]*\r?\n/, ""), email, depth + 1);
      }
      return;
    }

    const packing = (headers["content-transfer-encoding"] || "").toLowerCase();
    const bytes = packing === "base64" ? fromBase64(body) : packing === "quoted-printable" ? fromQuoted(body) : toBytes(body);
    if (/^message\/rfc822/i.test(type)) {
      readPart(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""), email, depth + 1);
      return;
    }

    const name = decodeHeader(option(headers["content-disposition"] || "", "filename") || option(type, "name")).replace(HIDDEN, "").trim();
    if (DANGEROUS.test(name)) {
      email.found.push({ weight: 4, reason: `Has an attached file that can run a program (${name.slice(0, 60)}). Do not open it` });
    } else if (PAGE.test(name)) {
      email.found.push({ weight: 3, reason: `Has an attached web page (${name.slice(0, 60)}). These often hide fake login pages` });
    }
    if (/^text\/html/i.test(type) || PAGE.test(name)) email.text.push(readPage(decode(bytes, option(type, "charset")), email));
    else if (/^text\//i.test(type)) email.text.push(decode(bytes, option(type, "charset")));
  }

  function checkSender(headers, found) {
    const from = decodeHeader(headers.from || "");
    const host = from.match(/@([a-z0-9.-]+)>?\s*$/i)?.[1].toLowerCase() || "";
    const name = readTwins(showHidden(from.replace(/<[^>]*>\s*$/, "")));
    const brand = host && MONEY_BRANDS.find((item) => item.title.test(name));
    if (brand && !brand.official.some((domain) => isDomain(host, domain))) {
      found.push({ weight: 4, reason: `The sender is called ${brand.name}, but the address ends in ${host}` });
    }
    const reply = headers["reply-to"] || "";
    if (host && FREE_MAIL.test(reply) && !FREE_MAIL.test(`@${host}`)) {
      found.push({ weight: 2, reason: "Answers go to a private mailbox, not to the company that seems to write" });
    }
  }

  return function readEmail(raw) {
    const email = { headers: {}, text: [], links: [], found: [], parts: 0, cut: false };
    readPart(raw, email, 0);
    checkSender(email.headers, email.found);
    const words = [decodeHeader(email.headers.subject || ""), ...email.text].join("\n");
    const found = [...email.found, ...analyzeText(`${words}\n${[...new Set(email.links)].join("\n")}`)];
    if (email.cut) found.push({ weight: 1, reason: "Has too many parts, so not all of it could be checked" });
    return found;
  };
})();

const FILE_BYTES = { txt: 200 * 1024, eml: 5 * 1024 * 1024 };

/** The warning signs in a .txt or .eml file. Throws an Error with a message for the visitor when it cannot be read. */
export async function readFile(file) {
  const kind = file.name.match(/\.(txt|eml)$/i)?.[1].toLowerCase();
  if (!kind) throw new Error("Choose a .txt or .eml file.");
  if (file.size > FILE_BYTES[kind]) throw new Error(kind === "txt" ? "Choose a .txt file smaller than 200 KB." : "Choose an .eml file smaller than 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Notepad can save text in UTF-16, which looks like nonsense when it is read as UTF-8.
  const wide = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "";
  if (!wide && bytes.includes(0)) throw new Error("This is not a text file, whatever its name says. Do not open it if someone you do not know sent it.");
  if (kind === "txt" || wide) {
    const text = new TextDecoder(wide || "utf-8").decode(bytes);
    if (!text.trim()) throw new Error("This file is empty.");
    return kind === "eml" ? readEmail(text) : analyzeText(text);
  }
  // Each letter keeps its byte, so every part can be read with its own alphabet.
  let raw = "";
  for (let at = 0; at < bytes.length; at += 8192) raw += String.fromCharCode(...bytes.subarray(at, at + 8192));
  if (!raw.trim()) throw new Error("This file is empty.");
  return readEmail(raw);
}
