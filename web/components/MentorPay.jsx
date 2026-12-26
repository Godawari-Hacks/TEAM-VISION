"use client";
// The visitor pays in their own eSewa app and types the transaction code here. The owner then looks for it in eSewa.
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { send } from "@/lib/api";
import { goTo } from "@/lib/use-request";
import { useAccount } from "./AccountProvider";
import { Icon } from "./Icon";

const ESEWA = "9815304368";

export function MentorPay({ booking, onSent }) {
  const { loadInbox } = useAccount();
  const [proof, setProof] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copy, setCopy] = useState("Copy number");
  const box = useRef(null);

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(ESEWA);
      setCopy("Copied");
    } catch {
      setCopy("Copy it by hand");
    }
    setTimeout(() => setCopy("Copy number"), 2000);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await send("mentor-paid", { code: booking.code, proof });
      flushSync(onSent);
      goTo(document.getElementById("mentor-thanks"));
      loadInbox();
    } catch (problem) {
      flushSync(() => setError({ words: problem.message, field: problem.field }));
      if (problem.field === "proof") box.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  if (booking.sent) {
    return (
      <p className="mentor-thanks" id="mentor-thanks" tabIndex={-1}>
        Thank you. We will look for your payment in eSewa, then contact you to confirm your time.
      </p>
    );
  }

  const wrong = error?.field === "proof";
  return (
    <form className="mentor-pay recovery-fields" id="mentor-pay" noValidate onSubmit={submit}>
      <h3 id="mentor-pay-title" tabIndex={-1}>
        Pay <span id="mentor-pay-price">{booking.price}</span> with eSewa
      </h3>
      <p>If we cannot give you a mentor, we return the full price.</p>
      <ol>
        <li>
          Open your eSewa app and choose <b>Send Money</b>.
        </li>
        <li>
          Send exactly <b id="mentor-pay-amount">{booking.price}</b> to this eSewa number:{" "}
          <span className="mentor-esewa">
            <b id="mentor-esewa">{ESEWA}</b>
            <button className="secondary" type="button" id="mentor-copy" onClick={copyNumber}>
              {copy}
            </button>
          </span>
        </li>
        <li>
          Write <b id="mentor-pay-code">{booking.code}</b> in the remarks.
        </li>
        <li>Come back here and enter the transaction code from your eSewa receipt.</li>
      </ol>
      <div>
        <label htmlFor="mentor-proof">eSewa transaction code</label>
        <input
          id="mentor-proof"
          name="proof"
          type="text"
          maxLength={40}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          ref={box}
          value={proof}
          onChange={(event) => setProof(event.target.value)}
          aria-invalid={wrong || undefined}
          aria-describedby="mentor-pay-safe mentor-proof-error"
        />
        <p className="recovery-error" id="mentor-proof-error">
          {wrong ? error.words : ""}
        </p>
      </div>
      <p className="note" id="mentor-pay-safe">
        <Icon name="lock-key-fill" />
        Pay only inside your own eSewa app. We never ask for your eSewa PIN, password or OTP.
      </p>
      <p className="request-message" id="mentor-pay-message" role="alert">
        {error && !wrong ? error.words : ""}
      </p>
      <button className="primary" type="submit" disabled={busy}>
        I have paid
      </button>
    </form>
  );
}
