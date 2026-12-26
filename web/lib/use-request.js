import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useAccount } from "@/components/AccountProvider";
import { send } from "./api";
import { useKept } from "./kept";
import { EMPTY } from "./requests";

const WITH_NOTE = ["details", "amount", "name", "contact", "agree", "day", "time"]; // Fields that can show their own error.

/** Scrolls to an element and puts the focus on it. */
export function goTo(element) {
  element?.scrollIntoView({ block: "center", behavior: "instant" });
  element?.focus({ preventScroll: true });
}

/**
 * The Recovery and Mentors forms work the same way: fill in, send, get a number. "name" starts their ids.
 * The answers stay while the visitor looks at another page.
 */
export function useRequest(name, action, more, onSaved) {
  const [values, setValues] = useKept(name, EMPTY[name]);
  const [done, setDone] = useKept(`${name}-done`, null); // { code, removed }
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const form = useRef(null);
  const { loadInbox } = useAccount();

  const set = (field, value) => setValues((old) => ({ ...old, [field]: value }));

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const { code, removed } = await send(action, { ...values, ...more });
      flushSync(() => {
        setDone({ code, removed });
        setValues(EMPTY[name]);
        onSaved?.(code);
      });
      goTo(document.getElementById(`${name}-pay-title`) || document.getElementById(`${name}-done`));
      loadInbox();
    } catch (problem) {
      const field = WITH_NOTE.includes(problem.field) && problem.field in values ? problem.field : "";
      flushSync(() => setError({ words: problem.message, field }));
      if (field) form.current?.elements[field].focus();
    } finally {
      setBusy(false);
    }
  }

  function again() {
    flushSync(() => setDone(null));
    form.current?.elements.details.focus();
  }

  return { name, values, set, error, busy, form, submit, done, again };
}
