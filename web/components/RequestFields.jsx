"use client";
import { Icon } from "./Icon";

const describedBy = (id, hints) => [...hints, `${id}-error`].join(" ");

/** The words under a field when the server refuses it. */
function FieldError({ request, field }) {
  return (
    <p className="recovery-error" id={`${request.name}-${field}-error`}>
      {request.error?.field === field ? request.error.words : ""}
    </p>
  );
}

/** A labelled box. "as" is input, textarea or select. */
export function Field({ request, field, label, hints = [], before, as: Box = "input", ...rest }) {
  const id = `${request.name}-${field}`;
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      {before}
      <Box
        id={id}
        name={field}
        value={request.values[field]}
        onChange={(event) => request.set(field, event.target.value)}
        aria-invalid={request.error?.field === field || undefined}
        aria-describedby={describedBy(id, hints)}
        {...(Box === "input" ? { type: "text" } : {})}
        {...rest}
      />
      <FieldError request={request} field={field} />
    </div>
  );
}

/** Name and contact, side by side. */
export function WhoFields({ request }) {
  return (
    <div className="recovery-pair">
      <Field request={request} field="name" label="Your name" maxLength={60} autoComplete="name" />
      <Field
        request={request}
        field="contact"
        label="Phone or email"
        maxLength={254}
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
      />
    </div>
  );
}

export function Agree({ request, children }) {
  const id = `${request.name}-agree`;
  return (
    <div>
      <label className="check">
        <input
          id={id}
          name="agree"
          type="checkbox"
          checked={request.values.agree}
          onChange={(event) => request.set("agree", event.target.checked)}
          aria-invalid={request.error?.field === "agree" || undefined}
          aria-describedby={`${id}-error`}
        />
        {children}
      </label>
      <FieldError request={request} field="agree" />
    </div>
  );
}

/** The warning about codes, a problem without a field of its own, and the button. */
export function SendRow({ request, warning, button, children }) {
  return (
    <>
      <p className="note" id={`${request.name}-secret`}>
        <Icon name="lock-key-fill" />
        {warning}
      </p>
      {children}
      <p className="request-message" id={`${request.name}-message`} role="alert">
        {request.error && !request.error.field ? request.error.words : ""}
      </p>
      <button className="primary" type="submit" disabled={request.busy}>
        {button}
      </button>
    </>
  );
}

/** One choice in a group of cards. */
export function Choice({ request, field, value, children }) {
  return (
    <label>
      {children}
      <input
        type="radio"
        name={field}
        value={value}
        checked={request.values[field] === value}
        onChange={() => request.set(field, value)}
      />
    </label>
  );
}
