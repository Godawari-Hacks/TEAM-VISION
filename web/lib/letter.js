// Writes the report on the private help page. Nothing here is sent or stored.

export const EMPTY_LETTER = { to: "app", kind: "private", app: "", date: "", user: "", links: "", minor: false };

const STORY = {
  private: "Private sexual content that shows me was shared without my consent.",
  fake: "Fake sexual content that uses my face or body was shared without my consent. It was made or edited, and it is not real.",
  threat: "Someone is threatening to share private or fake sexual content that shows me. I do not consent to this.",
  account: "An account or advert is using my face without my permission to deceive other people.",
};
const SUBJECT = {
  private: "Private content shared without consent",
  fake: "Fake sexual content shared without consent",
  threat: "Threat to share private content",
  account: "My face used to deceive people",
};

// The date box gives year-month-day. Read as local time, so the day never shifts.
const niceDate = (value) =>
  new Date(`${value}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export function writeLetter({ to, kind, minor, date, ...typed }) {
  const police = to === "police";
  const app = typed.app.trim();
  const user = typed.user.trim();
  const links = typed.links.split("\n").map((link) => link.trim()).filter(Boolean);
  const shared = kind === "private" || kind === "fake";

  const details = [
    app && police && `App or website: ${app}`,
    user && `Account or number: ${user}`,
    date && `First seen: ${niceDate(date)}`,
    links.length && `Links:\n${links.map((link) => `- ${link}`).join("\n")}`,
  ].filter(Boolean);

  const request = police
    ? `Please register my complaint${shared ? ", find who is responsible and help me get the content removed" : " and find who is responsible"}.`
    : {
        threat: "Please act on this account, stop the content from being posted, and keep the records for the police.",
        account: "Please remove the account or advert, and keep the records for the police.",
      }[kind] || "Please remove it, stop it from being posted again, and keep the records for the police.";

  return [
    police ? "To: Cyber Bureau, Nepal Police\nBhotahiti, Kathmandu" : `To: the safety team${app ? ` at ${app}` : ""}`,
    `Subject: ${SUBJECT[kind]}`,
    STORY[kind],
    minor && "The person shown is under 18. Please treat this as urgent.",
    details.join("\n"),
    request,
    minor && kind !== "account" && "To protect the person shown, no copy of the content is attached.",
    police ? "Name:\nPhone:\nDate:\nSignature:" : "Please reply with a report number.",
  ]
    .filter(Boolean)
    .join("\n\n");
}
