"use client";
// The private help page. Nothing here is sent or stored: no requests, no cookies, no browser storage.
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Icon, LogoMark } from "@/components/Icon";
import { EMPTY_LETTER } from "@/lib/letter";
import { Calls } from "./Calls";
import { Letter } from "./Letter";
import { Steps } from "./Steps";

const WHAT = [
  ["threat", "Someone threatens to share it"],
  ["online", "It is already online"],
  ["chats", "People pass it around in chats"],
  ["scam", "My face is used to cheat others"],
];
const AGE = [
  ["adult", "18 or older"],
  ["minor", "Under 18, or not sure"],
];

function leave() {
  // Empty the page first, because the next one can take a while on a slow connection.
  document.title = "Google";
  document.body.replaceChildren();
  document.documentElement.style.background = "#fff";
  window.location.replace("https://www.google.com/");
}

/** Pressing Esc twice within a second leaves the page. */
function useEscapeTwice() {
  useEffect(() => {
    let last = -Infinity;
    function press(event) {
      if (event.key !== "Escape" || event.repeat) return;
      if (event.timeStamp - last < 1000) leave();
      last = event.timeStamp;
    }
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, []);
}

function goTo(id) {
  const title = document.getElementById(id);
  title.focus({ preventScroll: true });
  title.closest("section").scrollIntoView();
}

export function HelpPage() {
  const [ready, setReady] = useState(false); // Without JavaScript every step shows.
  const [answers, setAnswers] = useState({ what: "", age: "" });
  const [steps, setSteps] = useState(null); // The answers the open steps are for.
  const [error, setError] = useState("");
  const [letter, setLetter] = useState(EMPTY_LETTER);
  const ask = useRef(null);
  useEscapeTwice();
  useEffect(() => setReady(true), []);

  function show(next) {
    setSteps(next);
    setLetter((old) => ({
      ...old,
      kind: { threat: "threat", scam: "account" }[next.what] || "private",
      minor: next.age === "minor",
    }));
  }

  // Once the steps are open they follow every new choice.
  function choose(name, value) {
    const next = { ...answers, [name]: value };
    setAnswers(next);
    setError("");
    if (steps) show(next);
  }

  function submit(event) {
    event.preventDefault();
    if (answers.what && answers.age) {
      flushSync(() => show(answers));
      goTo("steps-title");
      return;
    }
    const missing = answers.what ? "age" : "what";
    setError(missing === "what" ? "Choose what is happening." : "Choose an age, so the steps are right.");
    ask.current.elements[missing][0].focus();
  }

  function writeTo(to) {
    flushSync(() => setLetter((old) => ({ ...old, to })));
    goTo("letter-title");
  }

  const options = (name, list) =>
    list.map(([value, words]) => (
      <label key={value}>
        <input type="radio" name={name} value={value} checked={answers[name] === value} onChange={() => choose(name, value)} />
        {words}
      </label>
    ));

  return (
    <div className="app">
      <a className="skip-link" href="#start">
        Skip to the steps
      </a>

      <header className="topbar help-bar">
        <a className="logo" href="/analyzer" aria-label="Back to ScamShield">
          <LogoMark />
          <span>
            <span className="logo-name">
              Scam<b>Shield</b>
            </span>
            <span className="logo-line">Back to the main site</span>
          </span>
        </a>
        <a
          className="exit"
          id="exit"
          href="https://www.google.com/"
          rel="noreferrer"
          onClick={(event) => {
            event.preventDefault();
            leave();
          }}
        >
          <Icon name="x-bold" />
          Leave this page fast
        </a>
      </header>

      <main>
        <section className="help-top" id="start" aria-labelledby="help-title">
          <div>
            <h1 id="help-title">Help with a fake or shared private video</h1>
            <p className="lead">This is not your fault. You do not have to prove the video is fake to get help.</p>
            <ul className="promises">
              <li><Icon name="lock-key-fill" /><span><b>We never ask for the video.</b> There is no upload on this page.</span></li>
              <li><Icon name="shield-check-fill" /><span><b>Nothing you type is sent or saved.</b> It is gone when you close the page.</span></li>
              <li><Icon name="x-bold" /><span><b>Need to hide this page?</b> Use the white button, or press Esc twice. It does not clear your browser history.</span></li>
            </ul>
            <p className="danger"><Icon name="siren-fill" /><span>In danger right now? Call the police on <a href="tel:100">100</a>.</span></p>
          </div>

          <form className="panel ask" id="ask" autoComplete="off" noValidate ref={ask} onSubmit={submit}>
            <fieldset>
              <legend>What is happening?</legend>
              {options("what", WHAT)}
            </fieldset>
            <fieldset className="two">
              <legend>How old is the person shown?</legend>
              {options("age", AGE)}
            </fieldset>
            <p className="ask-error" id="ask-error" role="alert">
              {error}
            </p>
            <button className="primary" type="submit">
              Show my steps
              <Icon name="arrow-right-bold" />
            </button>
          </form>
        </section>

        <Steps choice={steps} hidden={ready && !steps} onWrite={writeTo} />
        <Letter letter={letter} setLetter={setLetter} />
        <Calls />
      </main>
    </div>
  );
}
