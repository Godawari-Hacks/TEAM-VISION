// The chat. When the server has an Anthropic key, Claude answers what visitors type.
// Without one, or if Claude cannot be reached, it answers from the lists in chat-answers.js.
import { EMERGENCY, LOSS, answer } from "./chat-answers";
import { keep, peek } from "./kept";

export const NO_ROWS = [];
const said = []; // What the AI needs to understand follow-up questions.
let waiting = false;
let count = 0;

export const isWaiting = () => waiting;

export function add(who, reply) {
  const id = ++count;
  keep("chat", [...peek("chat", NO_ROWS), { id, who, reply }]);
  return id;
}

const remove = (id) => keep("chat", peek("chat", NO_ROWS).filter((row) => row.id !== id));

function state() {
  const status = peek("status", null);
  return { usesAI: status?.chat === true, videoReady: !status || Boolean(status.engine) };
}

async function askAI() {
  let response;
  try {
    response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: said.slice(-11) }),
      signal: AbortSignal.timeout(100_000),
    });
  } catch {
    throw new Error("The AI assistant cannot answer right now.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.answer) throw new Error(data.error || "The AI assistant cannot answer right now.");
  return data.answer;
}

async function sendToAI(text) {
  said.push({ role: "user", content: text });
  // After a loss every minute counts, so show the first steps without waiting for the AI.
  const lost = LOSS.test(text);
  if (lost) add("helper", { ...EMERGENCY, chips: undefined });
  waiting = true;
  const row = add("helper", { text: "Writing an answer", waiting: true });
  try {
    const reply = await askAI();
    said.push({ role: "assistant", content: reply });
    remove(row);
    keep("chat-busy", false);
    add("helper", { answer: reply, call: !lost && reply.includes("1247") });
  } catch (error) {
    said.pop();
    remove(row);
    const simple = lost ? { chips: EMERGENCY.chips } : answer(text, state());
    add("helper", simple.unknown || lost ? { ...simple, text: `${error.message} Please try again in a few minutes.` } : simple);
    if (!simple.unknown && !lost) keep("chat-busy", true);
  } finally {
    waiting = false;
  }
}

/** Answers what the visitor typed, or the suggestion they pressed. */
export function ask(raw, fromChip = false) {
  const text = raw.trim();
  if (!text) return;
  add("you", { text });
  if (state().usesAI && !fromChip) {
    sendToAI(text);
    return;
  }
  const reply = answer(text, state());
  add("helper", reply);
  if (reply.text) said.push({ role: "user", content: text }, { role: "assistant", content: reply.text });
}
