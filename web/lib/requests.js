// What the Recovery and Mentors forms hold, and the names used for the same things on the Admin page.
import { keep, peek } from "./kept";

export const KINDS = {
  money: { name: "Stolen money", hint: "When did you pay, and through which bank or wallet? What have you reported so far?" },
  identity: { name: "ID and online accounts", hint: "Which document or account is it, and what is being done with it?" },
  bank: { name: "Bank account", hint: "Which bank is it, and what changed on the account?" },
  compensation: { name: "Compensation", hint: "What did you lose, and what did the bank, company or police answer?" },
  mentor: { name: "Mentor booking" },
};

export const EMPTY = {
  recovery: { kind: "money", details: "", amount: "", name: "", contact: "", agree: false },
  mentor: { mentor: "wallets", plan: "session", day: "", time: "evening", details: "", name: "", contact: "", agree: false },
};

/** Fills in the visitor's own name and email, and takes them out again when they log out. */
export function fillOwnDetails(user, known) {
  for (const form of ["recovery", "mentor"]) {
    const values = { ...peek(form, EMPTY[form]) };
    for (const [field, detail] of [["name", "name"], ["contact", "email"]]) {
      if (user && !values[field]) values[field] = user[detail];
      if (!user && known && values[field] === known[detail]) values[field] = "";
    }
    keep(form, values);
  }
}
