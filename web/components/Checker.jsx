"use client";
// The analyzer: five tabs, one for each kind of thing to check. What the checks do is in lib/checker.js.
import { useEffect } from "react";
import {
  NO_IMAGE, changeImage, checkAddress, checkFile, checkImage, checkText, checkVideo, chooseImage, openTab, wantAI,
} from "@/lib/checker";
import { keep, useKept } from "@/lib/kept";
import { useStatus } from "@/lib/status";
import { Icon } from "./Icon";
import { Result } from "./Result";

const TABS = [
  ["message", "Message", "chat-circle-dots-fill"],
  ["link", "URL Link", "link-bold"],
  ["video", "Video", "video-camera-fill"],
  ["image", "Image", "image-fill"],
  ["file", "File", "file-text-fill"],
];

/** Runs a check and moves to the box that needs fixing, if any. */
const run = (check) => async (event) => {
  event.preventDefault();
  const missing = await check();
  if (missing) document.getElementById(missing)?.focus();
};

// Coming back to this page makes new, empty file boxes, so the chosen file is put back in.
const putBack = (file) => (input) => {
  if (!input || !file || input.files.length) return;
  const files = new DataTransfer();
  files.items.add(file);
  input.files = files.files;
};

const pane = (name, tab) => ({
  id: `pane-${name}`,
  role: "tabpanel",
  "aria-labelledby": `tab-${name}`,
  hidden: tab !== name,
});

export function Checker() {
  const [tab] = useKept("tab", "message");

  // Another page can ask for one tab, for example the chat's "Open the Video tab".
  const [wanted] = useKept("focus-tab", "");
  useEffect(() => {
    if (!wanted) return;
    document.getElementById(`tab-${wanted}`)?.focus();
    keep("focus-tab", "");
  }, [wanted]);

  function move(event) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = TABS.findIndex(([name]) => name === tab);
    const [next] = TABS[(index + step + TABS.length) % TABS.length];
    openTab(next);
    document.getElementById(`tab-${next}`).focus();
  }

  return (
    <div className="panel checker">
      <div className="tabs" role="tablist" aria-label="What do you want to check?" onKeyDown={move}>
        {TABS.map(([name, label, icon]) => (
          <button
            type="button"
            role="tab"
            key={name}
            id={`tab-${name}`}
            aria-controls={`pane-${name}`}
            aria-selected={tab === name}
            tabIndex={tab === name ? 0 : -1}
            onClick={() => openTab(name)}
          >
            <Icon name={icon} />
            {label}
          </button>
        ))}
      </div>
      <MessagePane tab={tab} />
      <LinkPane tab={tab} />
      <VideoPane tab={tab} />
      <ImagePane tab={tab} />
      <FilePane tab={tab} />
      <Result />
    </div>
  );
}

function Actions({ icon = "lock-key-fill", note, noteId, button, busy, disabled }) {
  return (
    <div className="actions">
      <p className="note" id={noteId}>
        <Icon name={icon} />
        <span>{note}</span>
      </p>
      <button className="primary" type="submit" disabled={disabled} aria-disabled={busy || undefined}>
        <Icon name="magnifying-glass-bold" />
        <span>{button}</span>
        <Icon name="arrow-right-bold" />
      </button>
    </div>
  );
}

function MessagePane({ tab }) {
  const [text, setText] = useKept("message", "");
  return (
    <form {...pane("message", tab)} noValidate onSubmit={run(() => checkText(text))}>
      <div className="field">
        <label className="visually-hidden" htmlFor="message">
          Suspicious message
        </label>
        <textarea
          id="message"
          maxLength={2000}
          rows={3}
          placeholder="Paste the suspicious message here…"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <span className="counter" id="counter">{`${text.length} / 2000`}</span>
      </div>
      <Actions note="Nothing is uploaded" button="Analyze Now" />
    </form>
  );
}

function LinkPane({ tab }) {
  const [link, setLink] = useKept("link", "");
  return (
    <form {...pane("link", tab)} noValidate onSubmit={run(() => checkAddress(link))}>
      <div className="field">
        <label className="visually-hidden" htmlFor="link">
          Suspicious link
        </label>
        <input
          id="link"
          type="text"
          inputMode="url"
          maxLength={2000}
          autoComplete="off"
          spellCheck={false}
          placeholder="Paste the link, for example www.example.com/login"
          value={link}
          onChange={(event) => setLink(event.target.value)}
        />
      </div>
      <Actions note="The link is never opened" button="Analyze Now" />
    </form>
  );
}

function videoNote(status) {
  if (!status || status.engine === "local") return "Not sent to any outside service";
  if (status.engine === "resemble") return "This video leaves your device";
  return "The video detector is not ready yet. This button turns on by itself when it is.";
}

function VideoPane({ tab }) {
  const status = useStatus();
  const [file, setFile] = useKept("video", null);
  const [asksMoney, setAsksMoney] = useKept("video-money", false);
  const [agreed, setAgreed] = useKept("video-agreed", false);
  const [busy] = useKept("busy", "");
  // This engine is an outside service, so the visitor has to agree first.
  const needsConsent = status?.engine === "resemble";

  return (
    <form {...pane("video", tab)} noValidate onSubmit={run(() => checkVideo({ file, asksMoney, needsConsent, agreed }))}>
      <div className="field notice">
        <label htmlFor="video">
          <strong>Choose a video</strong> to check its picture for signs of AI, up to 50 MB.
          <span id="video-limit">{needsConsent ? ` Only the first ${status.seconds} seconds are checked.` : ""}</span>
        </label>
        <input
          id="video"
          type="file"
          accept="video/*,.mkv,.avi,.3gp"
          ref={putBack(file)}
          onChange={(event) => setFile(event.target.files[0] || null)}
        />
        <label className="check">
          <input id="video-money" type="checkbox" checked={asksMoney} onChange={(event) => setAsksMoney(event.target.checked)} />
          It asks for money, a code or an investment
        </label>
        <label className="check" id="video-consent-row" hidden={!needsConsent}>
          <input id="video-consent" type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
          Send this video to Resemble AI, an outside service, to be checked
        </label>
      </div>
      <Actions
        icon="info-fill"
        noteId="video-note"
        note={videoNote(status)}
        button={busy === "video" ? "Checking…" : "Check Video"}
        busy={busy === "video"}
        disabled={Boolean(status && !status.engine)}
      />
    </form>
  );
}

function imageButton(busy, asked) {
  if (busy === "image") return "Reading…";
  return asked ? "Check Words Again" : "Check Image";
}

function ImagePane({ tab }) {
  const status = useStatus();
  const [image] = useKept("image", NO_IMAGE);
  const [busy] = useKept("busy", "");
  const open = tab === "image";

  useEffect(() => {
    if (!open) return;
    function paste(event) {
      const file = [...(event.clipboardData?.files || [])].find((item) => item.type.startsWith("image/"));
      if (!file || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      document.getElementById("image").value = "";
      chooseImage(file);
    }
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, [open]);

  return (
    <form {...pane("image", tab)} noValidate onSubmit={run(checkImage)}>
      <div className="field notice">
        <label htmlFor="image">
          <strong>Choose a screenshot or photo,</strong> or paste one here. We read its English or Nepali words and look for
          warning signs.
        </label>
        <input
          id="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => chooseImage(event.target.files[0])}
        />
        <label className="check" id="image-ai-row" hidden={!status?.images}>
          <input id="image-ai" type="checkbox" checked={image.wantsAI} onChange={(event) => wantAI(event.target.checked)} />
          Also check if AI made this photo
        </label>
        {/* A picture the visitor chose, straight from their device. */}
        <img id="image-preview" alt="Your picture" src={image.url || undefined} hidden={!image.url} />
        <div id="image-words-row" hidden={!image.asked}>
          <label htmlFor="image-words">
            <strong>Words we found.</strong> Fix any mistakes, then check again.
          </label>
          <textarea
            id="image-words"
            rows={5}
            maxLength={6000}
            value={image.words}
            onChange={(event) => changeImage({ words: event.target.value })}
          />
        </div>
      </div>
      <Actions
        note={image.wantsAI ? "Photo goes to our server, then is deleted" : "Read on your device, not uploaded"}
        button={imageButton(busy, image.asked)}
        busy={busy === "image"}
      />
    </form>
  );
}

function FilePane({ tab }) {
  function choose(event) {
    const input = event.target;
    const file = input.files[0];
    if (file) checkFile(file).finally(() => (input.value = ""));
  }
  return (
    <div {...pane("file", tab)}>
      <div className="field notice">
        <label htmlFor="file">
          <strong>Choose a text or email file</strong> (.txt up to 200 KB, .eml up to 5 MB). It is read on your device.
        </label>
        <input id="file" type="file" accept=".txt,.eml,text/plain,message/rfc822" onChange={choose} />
      </div>
    </div>
  );
}
