// Recovery requests, mentor bookings, and the Admin page that only the site owner sees. The server part is cases.py.

(() => {
  const admin = document.querySelector("#admin");
  const list = document.querySelector("#admin-list");

  const KINDS = {
    money: { name: "Stolen money", hint: "When did you pay, and through which bank or wallet? What have you reported so far?" },
    identity: { name: "ID and online accounts", hint: "Which document or account is it, and what is being done with it?" },
    bank: { name: "Bank account", hint: "Which bank is it, and what changed on the account?" },
    compensation: { name: "Compensation", hint: "What did you lose, and what did the bank, company or police answer?" },
    mentor: { name: "Mentor booking" },
  };
  const STATUSES = { new: "New", working: "Working on it", closed: "Closed" };
  const BOOKING_STATUSES = { new: "New, not paid yet", check: "Says paid, check eSewa", paid: "Paid", done: "Paid and finished", closed: "Cancelled" };

  async function send(action, body) {
    let response;
    try {
      response = await fetch(`./api/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch {
      throw new Error("Could not connect. Check your internet and try again.");
    }
    const data = await response.json().catch(() => ({}));
    if (response.ok) return data;
    throw Object.assign(new Error(data.error || "Something went wrong. Please try again."), { field: data.field });
  }

  function goTo(target) {
    target.scrollIntoView({ block: "center", behavior: "instant" });
    target.focus({ preventScroll: true });
  }

  /* ---------- Forms ---------- */

  // Both forms work the same way. "name" is the start of their ids, for example #mentor-form and #mentor-day-error.
  function requestForm(name, action, readFields, showChoice, onSaved = () => {}) {
    const part = (id) => document.querySelector(`#${name}-${id}`);
    const form = part("form");
    const fields = form.elements;
    const submits = form.querySelectorAll('[type="submit"]');
    const lock = (on) => submits.forEach((button) => (button.disabled = on));

    function clearErrors() {
      part("message").textContent = "";
      form.querySelectorAll(".recovery-error").forEach((note) => (note.textContent = ""));
      form.querySelectorAll("[aria-invalid]").forEach((input) => input.removeAttribute("aria-invalid"));
    }

    function showError({ message, field }) {
      const note = field && part(`${field}-error`);
      if (!note) {
        part("message").textContent = message;
        return;
      }
      note.textContent = message;
      fields[field].setAttribute("aria-invalid", "true");
      fields[field].focus();
    }

    form.addEventListener("change", () => showChoice(fields));

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submits[0].disabled) return;
      clearErrors();
      lock(true);
      try {
        const { code, removed } = await send(action, {
          details: fields.details.value,
          name: fields.name.value,
          contact: fields.contact.value,
          agree: fields.agree.checked,
          ...readFields(fields),
        });
        part("code").textContent = code;
        const target = onSaved(code) || part("done");
        part("removed").hidden = !removed;
        form.reset();
        showChoice(fields);
        form.hidden = true;
        part("done").hidden = false;
        goTo(target);
        loadInbox();
      } catch (error) {
        showError(error);
      } finally {
        lock(false);
      }
    });

    part("again").addEventListener("click", () => {
      part("done").hidden = true;
      form.hidden = false;
      fields.details.focus();
    });

    showChoice(fields);
  }

  requestForm(
    "recovery",
    "case",
    (fields) => ({ kind: fields.kind.value, amount: fields.amount.value }),
    (fields) => (document.querySelector("#recovery-hint").textContent = KINDS[fields.kind.value].hint)
  );

  const words = (input) => input.closest("label").querySelector("b").firstChild.textContent.trim();
  const picked = (name) => document.querySelector(`#mentor-form [name="${name}"]:checked`);
  requestForm(
    "mentor",
    "mentor",
    (fields) => ({
      mentor: fields.mentor.value,
      plan: fields.plan.value,
      price: Number(picked("plan").dataset.price), // The server refuses a price that is not its own.
      day: fields.day.value,
      time: fields.time.value,
    }),
    () => {
      document.querySelector("#mentor-choice").textContent = `${words(picked("plan"))} with ${words(picked("mentor"))}.`;
      document.querySelector("#mentor-price").textContent = picked("plan").closest("label").querySelector("strong").textContent;
    },
    (code) => {
      remember({ code, price: document.querySelector("#mentor-price").textContent });
      showBooking();
      return payTitle;
    }
  );

  /* ---------- Paying for a mentor ---------- */

  // The visitor pays in their own eSewa app and types the transaction code here. The owner then looks for it in eSewa.
  // The booking stays in this tab, because phones may reload the page while the eSewa app is open.
  const pay = document.querySelector("#mentor-pay");
  const payTitle = document.querySelector("#mentor-pay-title");
  const payMessage = document.querySelector("#mentor-pay-message");
  const proofError = document.querySelector("#mentor-proof-error");
  const thanks = document.querySelector("#mentor-thanks");
  const copy = document.querySelector("#mentor-copy");
  let booking = null; // { code, price, sent }, where sent is true after "I have paid"

  function remember(next) {
    booking = next;
    try {
      if (next) sessionStorage.setItem("mentor-booking", JSON.stringify(next));
      else sessionStorage.removeItem("mentor-booking");
    } catch {} // Paying also works without it.
  }

  function showBooking() {
    document.querySelector("#mentor-code").textContent = booking.code;
    document.querySelector("#mentor-pay-code").textContent = booking.code;
    document.querySelector("#mentor-pay-price").textContent = booking.price;
    document.querySelector("#mentor-pay-amount").textContent = booking.price;
    pay.hidden = Boolean(booking.sent);
    thanks.hidden = !booking.sent;
    document.querySelector("#mentor-form").hidden = true;
    document.querySelector("#mentor-done").hidden = false;
  }

  function clearPayErrors() {
    proofError.textContent = "";
    payMessage.textContent = "";
    pay.elements.proof.removeAttribute("aria-invalid");
  }

  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(document.querySelector("#mentor-esewa").textContent);
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Copy it by hand";
    }
    setTimeout(() => (copy.textContent = "Copy number"), 2000);
  });

  pay.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = pay.querySelector('[type="submit"]');
    if (button.disabled) return;
    clearPayErrors();
    button.disabled = true;
    try {
      await send("mentor-paid", { code: booking.code, proof: pay.elements.proof.value });
      pay.reset();
      remember({ ...booking, sent: true });
      showBooking();
      goTo(thanks);
      loadInbox();
    } catch (error) {
      (error.field === "proof" ? proofError : payMessage).textContent = error.message;
      if (error.field === "proof") {
        pay.elements.proof.setAttribute("aria-invalid", "true");
        pay.elements.proof.focus();
      }
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#mentor-again").addEventListener("click", () => {
    remember(null);
    pay.reset();
    clearPayErrors();
  });

  try {
    booking = JSON.parse(sessionStorage.getItem("mentor-booking"));
  } catch {}
  if (booking) showBooking();

  // Today in Nepal, up to 60 days ahead, the same as in cases.py.
  const day = document.querySelector("#mentor-day");
  const inNepal = (days) => new Date(Date.now() + days * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kathmandu" });
  day.min = inNepal(0);
  day.max = inNepal(60);

  /* ---------- Admin, for the owner ---------- */

  const isBooking = (item) => item.kind === "mentor";
  // cases.py keeps the code on the fourth line, above the words of the visitor.
  const paymentCode = (item) => (isBooking(item) && item.details.split("\n")[3]?.match(/^eSewa transaction code: (.+)$/)?.[1]) || "";
  const isReceived = (item) => isBooking(item) && ["paid", "done"].includes(item.status);
  const isPayment = (item) => isReceived(item) || (isBooking(item) && (item.status === "check" || Boolean(paymentCode(item))));

  const part = (kind) => ({ id: kind, name: KINDS[kind].name, part: true, has: (item) => item.kind === kind, empty: "No requests of this kind." });
  const VIEWS = [
    { id: "all", name: "All requests", has: () => true, empty: "No requests yet." },
    { id: "payments", name: "Transactions", has: isPayment, empty: "No payments yet. They appear here when a visitor enters an eSewa transaction code." },
    { id: "mentor", name: "Mentor bookings", has: isBooking, empty: "No mentor bookings yet." },
    { id: "recovery", name: "Recovery requests", has: (item) => !isBooking(item), empty: "No recovery requests yet." },
    part("money"),
    part("identity"),
    part("bank"),
    part("compensation"),
    { id: "accounts", name: "Accounts" },
  ];
  let view = VIEWS[0];
  let saved = { cases: [], accounts: [] };

  function element(tag, className, text = "") {
    const item = document.createElement(tag);
    item.className = className;
    item.textContent = text;
    return item;
  }

  const when = (seconds) => new Date(seconds * 1000).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  const rupees = (amount) => `Rs ${amount.toLocaleString("en-IN")}`;
  const rowsOf = (choice) => (choice.has ? saved.cases.filter(choice.has) : saved.accounts);

  async function change(code, status) {
    const note = document.querySelector("#admin-message");
    note.textContent = "";
    try {
      saved.cases = (await send("case-change", { code, status })).cases;
      showAdmin();
      note.textContent = status === "delete" ? `${code} was deleted.` : `${code}: ${{ ...STATUSES, ...BOOKING_STATUSES }[status]}.`;
    } catch (error) {
      note.textContent = error.message;
    }
  }

  function statusSelect(item) {
    const status = element("select", "");
    status.dataset.code = item.code;
    status.setAttribute("aria-label", `Status of ${item.code}`);
    Object.entries(isBooking(item) ? BOOKING_STATUSES : STATUSES).forEach(([value, label]) => status.add(new Option(label, value, false, value === item.status)));
    status.addEventListener("change", async () => {
      await change(item.code, status.value);
      (list.querySelector(`select[data-code="${item.code}"]`) || document.querySelector("#admin-view")).focus();
    });
    return status;
  }

  function contactLink(contact) {
    const link = element("a", "", contact);
    link.href = contact.includes("@") ? `mailto:${contact}` : `tel:${contact.replace(/[^\d+]/g, "")}`;
    return link;
  }

  function caseCard(item) {
    const card = element("li", "case");
    card.dataset.status = item.status;
    const facts = [item.code, KINDS[item.kind].name, when(item.created)];
    if (item.amount !== null) facts.push(`${isBooking(item) ? "Price" : "Lost"} ${rupees(item.amount)}`);

    const title = element("h3", "", `${item.name}, `);
    title.append(contactLink(item.contact));

    const remove = element("button", "text-btn", "Delete");
    remove.type = "button";
    remove.setAttribute("aria-label", `Delete ${item.code}`);
    remove.addEventListener("click", async () => {
      if (!window.confirm(`Delete request ${item.code} from ${item.name}? This cannot be undone.`)) return;
      await change(item.code, "delete");
      document.querySelector("#admin-view").focus();
    });

    const tools = element("div", "case-tools");
    tools.append(statusSelect(item), remove);
    card.append(title, element("p", "case-facts", facts.join(" · ")), element("p", "case-details", item.details), tools);
    return card;
  }

  function accountCard(person) {
    const card = element("li", "case");
    card.append(element("h3", "", person.name), element("p", "case-facts", person.email), element("p", "case-facts", `Joined ${when(person.created)}`));
    return card;
  }

  // The roles keep this a table for screen readers on phones, where the rows are shown as blocks.
  function paymentTable(items) {
    const names = ["Date", "From", "Booking", "Price", "eSewa code", "Status"];
    const table = element("table", "admin-table");
    table.setAttribute("role", "table");
    table.setAttribute("aria-labelledby", "admin-view");
    const top = table.createTHead().insertRow();
    names.forEach((name) => {
      const cell = element("th", "", name);
      cell.scope = "col";
      top.append(cell);
    });
    const body = table.createTBody();
    items.forEach((item) => {
      const row = body.insertRow();
      row.setAttribute("role", "row");
      const from = element("div", "", item.name);
      from.append(element("small", "", item.contact));
      const booking = element("div", "", item.code);
      booking.append(element("small", "", item.details.split("\n")[0]));
      const price = element("div", "admin-money", rupees(item.amount));
      const values = [element("div", "", when(item.created)), from, booking, price, element("div", "admin-code", paymentCode(item) || "Not given"), statusSelect(item)];
      values.forEach((value, index) => {
        const cell = row.insertCell();
        cell.setAttribute("role", "cell");
        cell.dataset.label = names[index];
        cell.append(value);
      });
    });
    return table;
  }

  function showSums() {
    const total = (items) => rupees(items.reduce((sum, item) => sum + item.amount, 0));
    const checks = saved.cases.filter((item) => item.status === "check");
    const sums = [
      ["New requests", saved.cases.filter((item) => item.status === "new").length],
      ["Payments to check", checks.length],
      ["Money to check", total(checks)],
      ["Money received", total(saved.cases.filter(isReceived))],
    ];
    document.querySelector("#admin-sums").replaceChildren(
      ...sums.map(([name, value]) => {
        const group = element("div", "");
        group.append(element("dt", "", name), element("dd", "", value));
        return group;
      })
    );
  }

  const viewButtons = VIEWS.map((choice) => {
    const button = element("button", choice.part ? "is-part" : "", choice.name);
    button.type = "button";
    button.append(element("span", ""));
    button.addEventListener("click", () => {
      view = choice;
      document.querySelector("#admin-message").textContent = "";
      showAdmin();
    });
    return button;
  });
  document.querySelector("#admin-views").append(...viewButtons);

  function showAdmin() {
    showSums();
    viewButtons.forEach((button, index) => {
      button.setAttribute("aria-pressed", VIEWS[index] === view);
      button.querySelector("span").textContent = rowsOf(VIEWS[index]).length;
    });
    document.querySelector("#admin-view").textContent = view.name;

    const rows = rowsOf(view);
    if (!rows.length) return list.replaceChildren(element("p", "admin-empty", view.empty));
    if (view.id === "payments") return list.replaceChildren(paymentTable(rows));
    const cards = element("ul", "");
    cards.append(...rows.map(view.has ? caseCard : accountCard));
    list.replaceChildren(cards);
  }

  // The owner's name card gets a way in to the Admin page.
  function showDoor() {
    document.querySelectorAll(".account-card").forEach((card) => {
      if (card.querySelector(".account-data")) return;
      const door = element("a", "account-data", "Open Admin");
      door.href = "#admin";
      door.addEventListener("click", () => {
        document.querySelector('.menu-btn[aria-expanded="true"]')?.click();
        loadInbox();
      });
      card.querySelector(".account-out").before(door);
    });
  }

  function showOwner({ cases, accounts }) {
    admin.hidden = !cases;
    saved = { cases: cases || [], accounts: accounts || [] };
    showAdmin();
    if (cases) showDoor();
  }

  const NOBODY = { cases: null, accounts: null };
  const loadInbox = () =>
    fetch("./api/cases")
      .then((response) => (response.ok ? response.json() : NOBODY))
      .then(showOwner)
      .catch(() => {});

  document.querySelector("#admin-refresh").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    await loadInbox();
    button.disabled = false;
    button.focus();
    document.querySelector("#admin-message").textContent = `Updated at ${new Date().toLocaleTimeString([], { timeStyle: "short" })}.`;
  });

  // account.js says who is logged in, at the start and after every change.
  let known = null;
  document.addEventListener("scamshield:user", ({ detail: user }) => {
    // Fill in the visitor's own details, and take them out again when they log out.
    [["name", "name"], ["contact", "email"]].forEach(([field, detail]) => {
      document.querySelectorAll(`#recovery-${field}, #mentor-${field}`).forEach((input) => {
        if (user && !input.value) input.value = user[detail];
        if (!user && known && input.value === known[detail]) input.value = "";
      });
    });
    known = user;
    if (user) loadInbox();
    else showOwner(NOBODY);
  });
})();
