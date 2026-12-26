// The last three checks, saved in this browser only.
import { keep } from "./kept";
import { LEVELS } from "./rules";

const KEY = "scamshield-history";

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) ? saved.filter((item) => item && LEVELS[item.level]) : [];
  } catch {
    return [];
  }
}

function write(items) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // Storage is blocked or full: the check still works, history is simply not kept.
  }
  keep("history", items);
}

export const loadHistory = () => keep("history", read());
export const clearHistory = () => write([]);

export function remember(label, kind, level, percent) {
  // Digits are masked so codes and account numbers are not kept.
  const masked = label.replace(/\s+/g, " ").trim().replace(/\d(?<!\.mp4)/gi, "•");
  const short = masked.length > 42 ? `${masked.slice(0, 42)}…` : masked;
  write([{ label: short, kind, level, percent, time: Date.now() }, ...read()].slice(0, 3));
}

export function timeAgo(time) {
  const minutes = Math.floor((Date.now() - time) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  return new Date(time).toLocaleDateString();
}
