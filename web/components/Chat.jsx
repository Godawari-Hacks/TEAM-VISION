"use client";
// The help window on every page. What it answers is in lib/chat.js and lib/chat-answers.js.
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { NO_ROWS, add, ask, isWaiting } from "@/lib/chat";
import { START } from "@/lib/chat-answers";
import { openTab } from "@/lib/checker";
import { keep, useKept } from "@/lib/kept";
import { LEVELS } from "@/lib/rules";
import { loadStatus, useStatus } from "@/lib/status";
import { Icon } from "./Icon";

const greeting = (usesAI) => ({
  text: usesAI
    ? "Hello. Ask me anything about scams and staying safe online, in English or Nepali. I am an AI, so I can be wrong. What you type is sent to Anthropic to write the answer. Never type a password, PIN or OTP here."
    : "Hello. I can check a message, explain common scams, or help if you lost money. I am a simple helper, not AI. Never type a password, PIN or OTP here.",
  chips: START,
});

export function Chat() {
  const router = useRouter();
  const [open, setOpen] = useKept("chat-open", false);
  const [rows] = useKept("chat", NO_ROWS);
  const [busy] = useKept("chat-busy", false);
  const usesAI = useStatus()?.chat === true;
  const [text, setText] = useState("");
  const opener = useRef(null);
  const input = useRef(null);
  const log = useRef(null);

  function toggle() {
    setOpen(!open);
    if (open) return;
    if (!rows.length) add("helper", { greeting: true });
    keep("chat-busy", false);
    loadStatus(); // The server says whether an AI key is saved.
  }

  function close() {
    setOpen(false);
    opener.current.focus();
  }

  useEffect(() => {
    if (open) input.current.focus({ preventScroll: true });
  }, [open]);

  // Show the start of a long answer, not its end. Closing forgets the place, so opening returns to the newest answer.
  useLayoutEffect(() => {
    const last = log.current.lastElementChild;
    if (!open || !last) return;
    log.current.scrollTop = rows.at(-1).who === "helper" ? last.offsetTop - 60 : log.current.scrollHeight;
  }, [open, rows]);

  function press(label) {
    if (label === "Open the Video tab") {
      setOpen(false);
      openTab("video");
      keep("focus-tab", "video");
      router.push("/analyzer");
      return;
    }
    input.current.focus({ preventScroll: true });
    if (!isWaiting()) ask(label, true);
  }

  function submit(event) {
    event.preventDefault();
    if (isWaiting()) return; // The typed text stays until the last answer arrives.
    if (text.trim() === "Open the Video tab") press(text.trim());
    else ask(text);
    setText("");
  }

  function key(event) {
    // Enter sends; Shift+Enter adds a line. Enter that only confirms typed Nepali letters is left alone.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form.requestSubmit();
  }

  function escape(event) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    close();
  }

  return (
    <>
      <button className="chat-open" id="chat-open" type="button" aria-expanded={open} aria-controls="chat" ref={opener} onClick={toggle}>
        <Icon name="chat-circle-dots-fill" />
        Ask for help
      </button>
      <section className="chat" id="chat" aria-labelledby="chat-title" hidden={!open} onKeyDown={escape}>
        <div className="chat-head">
          <div>
            <h2 id="chat-title">ScamShield assistant</h2>
            <p id="chat-kind">
              {busy ? "AI is busy: simple answers for now" : usesAI ? "AI answers. They can be wrong." : "Guided answers, not AI"}
            </p>
          </div>
          <button type="button" id="chat-close" aria-label="Close chat" onClick={close}>
            <Icon name="x-bold" />
          </button>
        </div>
        <div id="chat-log" role="log" aria-label="Chat messages" tabIndex={0} ref={log}>
          {rows.map(({ id, who, reply }, index) => (
            <Row
              key={id}
              who={who}
              reply={reply.greeting ? greeting(usesAI) : reply}
              // Only the newest suggestions stay, so old ones are not pressed by mistake.
              onChip={index === rows.length - 1 ? press : null}
            />
          ))}
        </div>
        <form id="chat-form" onSubmit={submit}>
          <label className="visually-hidden" htmlFor="chat-input">
            Your question or a suspicious message
          </label>
          <textarea
            id="chat-input"
            rows={1}
            maxLength={2000}
            placeholder="Ask, or paste a message"
            ref={input}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={key}
          />
          <button className="chat-send" type="submit" aria-label="Send">
            <Icon name="arrow-right-bold" />
          </button>
        </form>
      </section>
    </>
  );
}

function Row({ who, reply, onChip }) {
  const items = reply.steps || reply.list || [];
  const List = reply.steps ? "ol" : "ul";
  return (
    <div className={`chat-row ${who}${reply.waiting ? " waiting" : ""}`}>
      <span className="visually-hidden">{who === "you" ? "You:" : "Assistant:"}</span>
      <div className="bubble" data-level={reply.title ? reply.level : undefined}>
        {reply.title ? (
          <p className="chat-title">
            <Icon name={LEVELS[reply.level].icon} />
            {reply.title}
          </p>
        ) : null}
        {reply.text ? <p>{reply.text}</p> : null}
        {items.length > 0 ? (
          <List>
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </List>
        ) : null}
        {reply.after ? <p>{reply.after}</p> : null}
        {reply.answer ? <Paragraphs text={reply.answer} /> : null}
        {reply.call ? (
          <a className="chat-call" href="tel:1247">
            Call 1247
          </a>
        ) : null}
        {reply.page ? (
          <a className="chat-call" href="/help">
            Open the help page
          </a>
        ) : null}
      </div>
      {reply.chips && onChip ? (
        <div className="chips">
          {reply.chips.map((label) => (
            <button type="button" key={label} onClick={() => onChip(label)}>
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** AI answers are plain text. Lines that start with "- " or "1." become a list. */
function Paragraphs({ text }) {
  const blocks = [];
  for (const line of text.split("\n").map((part) => part.trim()).filter(Boolean)) {
    const [, mark, item] = line.match(/^([-*\u2022]|\d+[.)])\s+(.+)/) || [];
    const words = (item || line).replaceAll("**", "");
    const tag = !mark ? "p" : /\d/.test(mark) ? "ol" : "ul";
    if (mark && blocks.at(-1)?.tag === tag) blocks.at(-1).items.push(words);
    else blocks.push({ tag, items: [words] });
  }
  return blocks.map(({ tag: Tag, items }, index) =>
    Tag === "p" ? (
      <p key={index}>{items[0]}</p>
    ) : (
      <Tag key={index}>
        {items.map((words, place) => (
          <li key={place}>{words}</li>
        ))}
      </Tag>
    )
  );
}
