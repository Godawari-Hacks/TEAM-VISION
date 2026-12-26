"use client";
import { KINDS } from "@/lib/requests";
import { useRequest } from "@/lib/use-request";
import { Icon } from "./Icon";
import { Agree, Choice, Field, SendRow, WhoFields } from "./RequestFields";

const CHOICES = [
  ["money", "money-wavy-fill", "We build your dispute for the bank or wallet, with dates, amounts and transaction IDs."],
  ["identity", "identification-card-fill", "We help you win back hacked accounts, report fake profiles and report a misused ID."],
  ["bank", "bank-fill", "We help you secure a taken-over account and prepare the papers to unblock a frozen one."],
  ["compensation", "scales-fill", "We put your losses and evidence into a claim. Court work goes to a licensed lawyer."],
];

export function RecoveryForm() {
  const request = useRequest("recovery", "case");
  const { values, done } = request;

  return (
    <>
      <form id="recovery-form" noValidate ref={request.form} onSubmit={request.submit} hidden={Boolean(done)}>
        <fieldset className="recovery-kinds">
          <legend>What do you need help with?</legend>
          {CHOICES.map(([kind, icon, words]) => (
            <Choice request={request} field="kind" value={kind} key={kind}>
              <Icon name={icon} />
              <span>
                <b>{KINDS[kind].name}</b>
                <span>{words}</span>
              </span>
            </Choice>
          ))}
        </fieldset>

        <div className="panel recovery-fields">
          <h2>Tell us what happened</h2>
          <Field
            request={request}
            field="details"
            label="Your story"
            as="textarea"
            rows={5}
            maxLength={2000}
            hints={["recovery-hint", "recovery-secret"]}
            before={
              <p className="recovery-hint" id="recovery-hint">
                {KINDS[values.kind].hint}
              </p>
            }
          />
          <Field
            request={request}
            field="amount"
            label={
              <>
                Amount lost in rupees <small>(optional)</small>
              </>
            }
            inputMode="numeric"
            maxLength={16}
            autoComplete="off"
          />
          <WhoFields request={request} />
          <Agree request={request}>ScamShield may keep these details to work on my request</Agree>
          <SendRow
            request={request}
            warning="Never write an OTP, PIN, password or card number here."
            button="Ask for a free first look"
          />
        </div>
      </form>

      <div className="panel request-done" id="recovery-done" tabIndex={-1} aria-labelledby="recovery-done-title" hidden={!done}>
        <h2 id="recovery-done-title">We have your request</h2>
        <p>
          Your case number is{" "}
          <b className="request-code" id="recovery-code">
            {done?.code}
          </b>
          . Write it down.
        </p>
        <p>
          We will reply to the phone or email you gave, and we will always say this number first. If someone calls about your
          case without it, do not trust them.
        </p>
        <p id="recovery-removed" hidden={!done?.removed}>
          Your text had a code or a long number in it, so we removed it before saving.
        </p>
        <button className="secondary" type="button" id="recovery-again" onClick={request.again}>
          Send another request
        </button>
      </div>
    </>
  );
}
