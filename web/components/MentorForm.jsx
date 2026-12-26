"use client";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { keep, useKept } from "@/lib/kept";
import { EMPTY } from "@/lib/requests";
import { useRequest } from "@/lib/use-request";
import { Icon } from "./Icon";
import { MentorPay } from "./MentorPay";
import { Agree, Choice, Field, SendRow, WhoFields } from "./RequestFields";

// The people are examples until the real mentors are chosen.
const MENTORS = {
  wallets: { name: "Anisha", topic: "Wallets and banking", words: "Use eSewa, Khalti and mobile banking without falling for OTP tricks." },
  accounts: { name: "Rohan", topic: "Social media accounts", words: "Strong passwords, two-step verification and privacy settings, done together." },
  family: { name: "Maya", topic: "Family safety", words: "A simple phone safety plan for your parents and children." },
  career: { name: "Bikash", topic: "Learning cyber security", words: "First steps for students who want to study or work in this field." },
};

// The server refuses a price that is not its own (cases.py), so change both together.
const PLANS = {
  call: { name: "Quick call", words: "30 minutes, one question", price: 299 },
  session: { name: "Full session", words: "1 hour, step by step", price: 799 },
  month: { name: "One month", words: "4 sessions, with a plan to follow", price: 1999 },
};
const rupees = (amount) => `Rs ${amount.toLocaleString("en-IN")}`;

// Today in Nepal, up to 60 days ahead, the same as in cases.py.
const inNepal = (days) =>
  new Date(Date.now() + days * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kathmandu" });

/* The booking stays in this tab, because phones may reload the page while the eSewa app is open. */
const SAVED = "mentor-booking";

function saveBooking(booking) {
  keep(SAVED, booking);
  try {
    if (booking) sessionStorage.setItem(SAVED, JSON.stringify(booking));
    else sessionStorage.removeItem(SAVED);
  } catch {} // Paying also works without it.
}

export function MentorForm() {
  const [booking] = useKept(SAVED, null); // { code, price, sent }, where sent is true after "I have paid"
  const [days, setDays] = useState({});
  const [values] = useKept("mentor", EMPTY.mentor);
  const plan = PLANS[values.plan];
  const request = useRequest("mentor", "mentor", { price: plan.price }, (code) =>
    saveBooking({ code, price: rupees(plan.price) })
  );

  useEffect(() => {
    setDays({ min: inNepal(0), max: inNepal(60) });
    try {
      const saved = JSON.parse(sessionStorage.getItem(SAVED));
      if (saved) keep(SAVED, saved);
    } catch {}
  }, []);

  function again() {
    flushSync(() => saveBooking(null));
    request.again();
  }

  return (
    <>
      <form id="mentor-form" noValidate ref={request.form} onSubmit={request.submit} hidden={Boolean(booking)}>
        <fieldset className="recovery-kinds mentor-people">
          <legend>1. Choose a mentor</legend>
          <p className="mentor-example">
            <Icon name="info-fill" />
            <span>
              These four profiles are examples. The people in the photos are models, not our mentors. We are still choosing our
              mentors. Pick the topic you want, and we tell you who will teach you.
            </span>
          </p>
          {Object.entries(MENTORS).map(([id, mentor]) => (
            <Choice request={request} field="mentor" value={id} key={id}>
              <img src={`/assets/mentor-${id}.webp`} alt="" width={96} height={96} loading="lazy" />
              <span>
                <b>
                  {mentor.name} <small className="tag">Example</small>
                </b>
                <span className="mentor-topic">{mentor.topic}</span>
                <span>{mentor.words}</span>
              </span>
            </Choice>
          ))}
        </fieldset>

        <fieldset className="recovery-kinds mentor-plans">
          <legend>2. Choose how much help</legend>
          {Object.entries(PLANS).map(([id, { name, words, price }]) => (
            <Choice request={request} field="plan" value={id} key={id}>
              <span>
                <b>{name}</b>
                <span>{words}</span>
                <strong>{rupees(price)}</strong>
              </span>
            </Choice>
          ))}
        </fieldset>

        <div className="panel recovery-fields mentor-fields">
          <h2>3. Tell us when</h2>
          <div className="recovery-pair">
            <Field request={request} field="day" label="Day" type="date" {...days} />
            <Field request={request} field="time" label="Time" as="select">
              <option value="morning">Morning, 7 to 11</option>
              <option value="day">Daytime, 11 to 4</option>
              <option value="evening">Evening, 4 to 8</option>
            </Field>
          </div>
          <Field
            request={request}
            field="details"
            label="What do you want to learn?"
            as="textarea"
            rows={3}
            maxLength={1000}
            hints={["mentor-secret"]}
          />
          <WhoFields request={request} />
          <Agree request={request}>ScamShield may keep these details to arrange my booking</Agree>
          <SendRow
            request={request}
            warning="Never write an OTP, PIN or password here. Under 18? Book together with a parent."
            button="Pay now with eSewa"
          >
            <p className="mentor-total" aria-live="polite">
              <span id="mentor-choice">{`${plan.name} with ${MENTORS[values.mentor].name}.`}</span>
              <b id="mentor-price">{rupees(plan.price)}</b>
            </p>
          </SendRow>
        </div>
      </form>

      <div className="panel request-done" id="mentor-done" tabIndex={-1} aria-labelledby="mentor-done-title" hidden={!booking}>
        <h2 id="mentor-done-title">Your booking is saved</h2>
        <p>
          Your booking number is{" "}
          <b className="request-code" id="mentor-code">
            {booking?.code}
          </b>
          . Write it down.
        </p>
        <p>
          After you pay, we contact you to confirm the time and your mentor, and we will always say this number first. If
          someone asks for money without it, do not pay.
        </p>
        <p id="mentor-removed" hidden={!request.done?.removed}>
          Your text had a code or a long number in it, so we removed it before saving.
        </p>
        {booking ? <MentorPay booking={booking} onSent={() => saveBooking({ ...booking, sent: true })} /> : null}
        <button className="secondary" type="button" id="mentor-again" onClick={again}>
          Book another time
        </button>
      </div>
    </>
  );
}
