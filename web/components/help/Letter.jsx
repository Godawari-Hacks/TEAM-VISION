"use client";
import { useEffect, useRef, useState } from "react";
import { EMPTY_LETTER, writeLetter } from "@/lib/letter";

/** The form on the left writes the letter on the right. */
export function Letter({ letter, setLetter }) {
  const paper = useRef(null);
  const [copied, setCopied] = useState("");
  const [today, setToday] = useState();

  useEffect(() => {
    const now = new Date();
    setToday([now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-"));
  }, []);
  useEffect(() => setCopied(""), [letter]);

  const field = (name) => ({
    id: `l-${name}`,
    value: letter[name],
    onChange: (event) => setLetter({ ...letter, [name]: event.target.value }),
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(paper.current.textContent);
      setCopied("Copied. Paste it into the report.");
    } catch {
      getSelection().selectAllChildren(paper.current);
      setCopied("Press Ctrl+C to copy the marked text.");
    }
  }

  return (
    <section className="content" id="letter" aria-labelledby="letter-title">
      <h2 id="letter-title" tabIndex={-1}>
        Write your report
      </h2>
      <p className="intro">
        Fill in what you know. The letter writes itself, and you decide where to send it. Do not describe the video or attach it.
      </p>
      <div className="letter">
        <form id="letter-form" autoComplete="off" noValidate onSubmit={(event) => event.preventDefault()}>
          <div>
            <label htmlFor="l-to">Who is it for?</label>
            <select {...field("to")}>
              <option value="app">The app or website</option>
              <option value="police">Nepal Police Cyber Bureau</option>
            </select>
          </div>
          <div>
            <label htmlFor="l-kind">What happened?</label>
            <select {...field("kind")}>
              <option value="private">Private content of me was shared</option>
              <option value="fake">Fake sexual content of me was shared</option>
              <option value="threat">Someone threatens to share it</option>
              <option value="account">My face is used to cheat others</option>
            </select>
          </div>
          <div>
            <label htmlFor="l-app">App or website</label>
            <input {...field("app")} type="text" maxLength={60} placeholder="For example TikTok" />
          </div>
          <div>
            <label htmlFor="l-date">Day you first saw it</label>
            <input {...field("date")} type="date" max={today} />
          </div>
          <div className="wide">
            <label htmlFor="l-user">Account or phone number that did it</label>
            <input {...field("user")} type="text" maxLength={120} spellCheck={false} autoCapitalize="none" />
          </div>
          <div className="wide">
            <label htmlFor="l-links">Links, one on each line</label>
            <textarea {...field("links")} rows={3} maxLength={3000} spellCheck={false} autoCapitalize="none" />
          </div>
          <label className="check wide">
            <input
              id="l-minor"
              type="checkbox"
              checked={letter.minor}
              onChange={(event) => setLetter({ ...letter, minor: event.target.checked })}
            />
            The person shown is under 18
          </label>
          <button className="secondary wide" type="button" onClick={() => setLetter(EMPTY_LETTER)}>
            Clear everything
          </button>
        </form>

        <div className="paper-side">
          <div className="paper" id="paper" role="region" aria-label="Your letter" tabIndex={0} ref={paper}>
            {writeLetter(letter)}
          </div>
          <div className="paper-actions">
            <button className="primary" type="button" id="copy" onClick={copy}>
              Copy the letter
            </button>
            <button className="secondary" type="button" id="print" onClick={() => window.print()}>
              Print or save as PDF
            </button>
            <p id="copied" role="status">
              {copied}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
