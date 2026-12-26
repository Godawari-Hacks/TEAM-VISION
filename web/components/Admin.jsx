"use client";
// Every request, payment and account, for the site owner. The server (cases.py) decides who that is.
import { useEffect, useState } from "react";
import { useKept } from "@/lib/kept";
import { KINDS } from "@/lib/requests";
import { useAccount } from "./AccountProvider";

const STATUSES = { new: "New", working: "Working on it", closed: "Closed" };
const BOOKING_STATUSES = {
  new: "New, not paid yet",
  check: "Says paid, check eSewa",
  paid: "Paid",
  done: "Paid and finished",
  closed: "Cancelled",
};

const isBooking = (item) => item.kind === "mentor";
// cases.py keeps the code on the fourth line, above the words of the visitor.
const paymentCode = (item) =>
  (isBooking(item) && item.details.split("\n")[3]?.match(/^eSewa transaction code: (.+)$/)?.[1]) || "";
const isReceived = (item) => isBooking(item) && ["paid", "done"].includes(item.status);
const isPayment = (item) => isReceived(item) || (isBooking(item) && (item.status === "check" || Boolean(paymentCode(item))));

const part = (kind) => ({
  id: kind,
  name: KINDS[kind].name,
  part: true,
  has: (item) => item.kind === kind,
  empty: "No requests of this kind.",
});
const VIEWS = [
  { id: "all", name: "All requests", has: () => true, empty: "No requests yet." },
  {
    id: "payments",
    name: "Transactions",
    has: isPayment,
    empty: "No payments yet. They appear here when a visitor enters an eSewa transaction code.",
  },
  { id: "mentor", name: "Mentor bookings", has: isBooking, empty: "No mentor bookings yet." },
  { id: "recovery", name: "Recovery requests", has: (item) => !isBooking(item), empty: "No recovery requests yet." },
  part("money"),
  part("identity"),
  part("bank"),
  part("compensation"),
  { id: "accounts", name: "Accounts" },
];

const when = (seconds) => new Date(seconds * 1000).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
const rupees = (amount) => `Rs ${amount.toLocaleString("en-IN")}`;
const total = (items) => rupees(items.reduce((sum, item) => sum + item.amount, 0));
const focus = (selector) => document.querySelector(selector)?.focus();

export function Admin() {
  const { inbox } = useAccount();
  if (inbox) return <Inbox inbox={inbox} />;
  return (
    <section className="content owner-closed">
      <h1 tabIndex={-1}>Admin</h1>
      <p className="intro">Only the owner account can open this page. Log in with it first.</p>
    </section>
  );
}

function Inbox({ inbox }) {
  const { loadInbox, changeCase } = useAccount();
  const [viewId, setViewId] = useKept("admin-view", "all");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const view = VIEWS.find((choice) => choice.id === viewId);
  const rowsOf = (choice) => (choice.has ? inbox.cases.filter(choice.has) : inbox.accounts);
  const rows = rowsOf(view);

  // The page can open before the owner's data has arrived, and then a new title takes its place.
  useEffect(() => {
    if (document.activeElement === document.body) document.getElementById("admin-title").focus({ preventScroll: true });
  }, []);

  async function refresh(event) {
    const button = event.currentTarget;
    setBusy(true);
    await loadInbox();
    setBusy(false);
    setMessage(`Updated at ${new Date().toLocaleTimeString([], { timeStyle: "short" })}.`);
    setTimeout(() => button.focus());
  }

  async function change(code, status) {
    setMessage("");
    try {
      await changeCase(code, status);
      setMessage(status === "delete" ? `${code} was deleted.` : `${code}: ${{ ...STATUSES, ...BOOKING_STATUSES }[status]}.`);
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <section className="content" id="admin" aria-labelledby="admin-title">
      <div className="admin-head" id="owner">
        <div>
          <h1 id="admin-title" tabIndex={-1}>
            Admin
          </h1>
          <p className="intro">Every request, payment and account. Only you can open this page.</p>
        </div>
        <button className="secondary" type="button" id="admin-refresh" disabled={busy} onClick={refresh}>
          Refresh
        </button>
      </div>
      <Sums cases={inbox.cases} />
      <div className="admin-split">
        <div className="admin-views" id="admin-views" role="group" aria-label="Choose what to see">
          {VIEWS.map((choice) => (
            <button
              type="button"
              key={choice.id}
              className={choice.part ? "is-part" : undefined}
              aria-pressed={choice === view}
              onClick={() => {
                setMessage("");
                setViewId(choice.id);
              }}
            >
              {choice.name}
              <span>{rowsOf(choice).length}</span>
            </button>
          ))}
        </div>
        <div className="panel admin-panel">
          <h2 id="admin-view" tabIndex={-1}>
            {view.name}
          </h2>
          <p className="admin-message" id="admin-message" role="status">
            {message}
          </p>
          <div id="admin-list">
            <Rows view={view} rows={rows} change={change} />
          </div>
        </div>
      </div>
    </section>
  );
}

function Sums({ cases }) {
  const checks = cases.filter((item) => item.status === "check");
  const sums = [
    ["New requests", cases.filter((item) => item.status === "new").length],
    ["Payments to check", checks.length],
    ["Money to check", total(checks)],
    ["Money received", total(cases.filter(isReceived))],
  ];
  return (
    <dl className="admin-sums" id="admin-sums">
      {sums.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Rows({ view, rows, change }) {
  if (!rows.length) return <p className="admin-empty">{view.empty}</p>;
  if (view.id === "payments") return <Payments rows={rows} change={change} />;
  return (
    <ul>
      {view.has
        ? rows.map((item) => <Case key={item.code} item={item} change={change} />)
        : rows.map((person) => <Person key={person.email} person={person} />)}
    </ul>
  );
}

function Status({ item, change }) {
  const [picked, setPicked] = useState(null); // Shown at once, while the server saves it.

  async function pick(event) {
    setPicked(event.target.value);
    await change(item.code, event.target.value);
    setPicked(null);
    // The request may have left this list, so then the list's title gets the focus.
    const same = document.querySelector(`#admin-list select[data-code="${item.code}"]`);
    (same || document.getElementById("admin-view"))?.focus();
  }

  return (
    <select data-code={item.code} aria-label={`Status of ${item.code}`} value={picked ?? item.status} onChange={pick}>
      {Object.entries(isBooking(item) ? BOOKING_STATUSES : STATUSES).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}

function Case({ item, change }) {
  const facts = [item.code, KINDS[item.kind].name, when(item.created)];
  if (item.amount !== null) facts.push(`${isBooking(item) ? "Price" : "Lost"} ${rupees(item.amount)}`);

  async function remove() {
    if (!window.confirm(`Delete request ${item.code} from ${item.name}? This cannot be undone.`)) return;
    await change(item.code, "delete");
    focus("#admin-view");
  }

  const contact = item.contact.includes("@") ? `mailto:${item.contact}` : `tel:${item.contact.replace(/[^\d+]/g, "")}`;
  return (
    <li className="case" data-status={item.status}>
      <h3>
        {`${item.name}, `}
        <a href={contact}>{item.contact}</a>
      </h3>
      <p className="case-facts">{facts.join(" · ")}</p>
      <p className="case-details">{item.details}</p>
      <div className="case-tools">
        <Status item={item} change={change} />
        <button type="button" className="text-btn" aria-label={`Delete ${item.code}`} onClick={remove}>
          Delete
        </button>
      </div>
    </li>
  );
}

function Person({ person }) {
  return (
    <li className="case">
      <h3>{person.name}</h3>
      <p className="case-facts">{person.email}</p>
      <p className="case-facts">{`Joined ${when(person.created)}`}</p>
    </li>
  );
}

// The roles keep this a table for screen readers on phones, where the rows are shown as blocks.
function Payments({ rows, change }) {
  const columns = [
    ["Date", (item) => <div>{when(item.created)}</div>],
    ["From", (item) => <div>{item.name}<small>{item.contact}</small></div>],
    ["Booking", (item) => <div>{item.code}<small>{item.details.split("\n")[0]}</small></div>],
    ["Price", (item) => <div className="admin-money">{rupees(item.amount)}</div>],
    ["eSewa code", (item) => <div className="admin-code">{paymentCode(item) || "Not given"}</div>],
    ["Status", (item) => <Status item={item} change={change} />],
  ];
  return (
    <table className="admin-table" role="table" aria-labelledby="admin-view">
      <thead>
        <tr>
          {columns.map(([name]) => (
            <th scope="col" key={name}>
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((item) => (
          <tr role="row" key={item.code}>
            {columns.map(([name, cell]) => (
              <td role="cell" data-label={name} key={name}>
                {cell(item)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
