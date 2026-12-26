"use client";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { send } from "@/lib/api";
import { Icon } from "./Icon";

const WORDS = {
  login: { title: "Log in", action: "Log in", ask: "New here?", other: "Sign up" },
  signup: { title: "Create an account", action: "Sign up", ask: "Already have an account?", other: "Log in" },
};
const EMPTY = { name: "", email: "", password: "" };

const visible = (selector) => [...document.querySelectorAll(selector)].find((item) => item.offsetParent);

/** Log in and Sign up, opened from either top bar. */
export function AccountDialog({ mode, setMode, onUser }) {
  const dialog = useRef(null);
  const opener = useRef(null);
  const inputs = useRef({});
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const joining = mode === "signup";
  const words = WORDS[mode || "login"];

  useEffect(() => {
    if (!mode) return;
    if (!dialog.current.open) {
      opener.current = document.activeElement;
      dialog.current.showModal();
    }
    inputs.current[mode === "signup" ? "name" : "email"]?.focus();
  }, [mode]);

  function closed() {
    setMode(null);
    setValues(EMPTY);
    setError(null);
    setShown(false);
    if (opener.current?.offsetParent) opener.current.focus();
  }

  function swap() {
    setError(null);
    setMode(joining ? "login" : "signup");
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const { user } = await send(mode, values);
      flushSync(() => onUser(user));
      dialog.current.close();
      visible(".account-chip")?.focus();
    } catch (problem) {
      flushSync(() => setError({ words: problem.message, field: problem.field }));
      if (problem.field !== "name" || joining) inputs.current[problem.field]?.focus();
    } finally {
      setBusy(false);
    }
  }

  const field = (name) => ({
    id: `account-${name}`,
    name,
    ref: (input) => {
      inputs.current[name] = input;
    },
    value: values[name],
    onChange: (event) => setValues((old) => ({ ...old, [name]: event.target.value })),
    "aria-invalid": error?.field === name || undefined,
    "aria-describedby": name === "password" ? "account-password-error account-hint" : `account-${name}-error`,
  });
  const note = (name) => (
    <p className="account-error" id={`account-${name}-error`}>
      {error?.field === name ? error.words : ""}
    </p>
  );
  const placed = error && (error.field === "email" || error.field === "password" || (error.field === "name" && joining));

  return (
    <dialog
      id="account"
      aria-labelledby="account-title"
      ref={dialog}
      onClose={closed}
      onPointerDown={(event) => event.target === dialog.current && dialog.current.close()}
    >
      <form id="account-form" noValidate onSubmit={submit}>
        <div className="account-head">
          <h2 id="account-title">{words.title}</h2>
          <button type="button" id="account-close" aria-label="Close" onClick={() => dialog.current.close()}>
            <Icon name="x-bold" />
          </button>
        </div>
        <div className="account-row" id="account-name-row" hidden={!joining}>
          <label htmlFor="account-name">Name</label>
          <input type="text" maxLength={60} autoComplete="name" disabled={!joining} {...field("name")} />
          {note("name")}
        </div>
        <div className="account-row">
          <label htmlFor="account-email">Email</label>
          <input type="email" maxLength={254} autoComplete="email" spellCheck={false} autoCapitalize="none" {...field("email")} />
          {note("email")}
        </div>
        <div className="account-row">
          <label htmlFor="account-password">Password</label>
          <div className="account-password">
            <input
              type={shown ? "text" : "password"}
              maxLength={200}
              autoComplete={joining ? "new-password" : "current-password"}
              {...field("password")}
            />
            <button type="button" id="account-show" aria-label={shown ? "Hide password" : "Show password"} onClick={() => setShown(!shown)}>
              {shown ? "Hide" : "Show"}
            </button>
          </div>
          {note("password")}
          <p id="account-hint" hidden={!joining}>
            At least 8 characters. Do not reuse your email or bank password.
          </p>
        </div>
        <p id="account-message" role="alert">
          {error && !placed ? error.words : ""}
        </p>
        <button className="account-submit" type="submit" disabled={busy}>
          {busy ? "Please wait" : words.action}
        </button>
        <p id="account-notice" hidden={!joining}>
          ScamShield saves your name, email and a scrambled copy of your password. You can also check messages without an account.
        </p>
        <p className="account-swap">
          <span>{words.ask}</span>{" "}
          <button type="button" id="account-swap" onClick={swap}>
            {words.other}
          </button>
        </p>
      </form>
    </dialog>
  );
}
