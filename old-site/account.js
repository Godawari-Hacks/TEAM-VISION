// Log in and Sign up: the buttons in both top bars and the window they open. The server part is accounts.py.

(() => {
  const dialog = document.querySelector("#account");
  const form = document.querySelector("#account-form");
  const title = document.querySelector("#account-title");
  const message = document.querySelector("#account-message");
  const submit = form.querySelector(".account-submit");
  const swap = document.querySelector("#account-swap");
  const show = document.querySelector("#account-show");
  const nameRow = document.querySelector("#account-name-row");
  const hint = document.querySelector("#account-hint");
  const notice = document.querySelector("#account-notice");
  const { name, email, password } = form.elements;

  const WORDS = {
    login: { title: "Log in", action: "Log in", ask: "New here?", other: "Sign up" },
    signup: { title: "Create an account", action: "Sign up", ask: "Already have an account?", other: "Log in" },
  };
  let mode = "login";
  let opener = null;

  /* ---------- Window ---------- */

  function clearErrors() {
    message.textContent = "";
    form.querySelectorAll(".account-error").forEach((note) => (note.textContent = ""));
    [name, email, password].forEach((input) => input.removeAttribute("aria-invalid"));
  }

  function setMode(next) {
    mode = next;
    const words = WORDS[mode];
    const joining = mode === "signup";
    title.textContent = words.title;
    submit.textContent = words.action;
    swap.previousElementSibling.textContent = words.ask;
    swap.textContent = words.other;
    nameRow.hidden = !joining;
    name.disabled = !joining;
    hint.hidden = !joining;
    notice.hidden = !joining;
    password.autocomplete = joining ? "new-password" : "current-password";
    clearErrors();
  }

  function showPassword(visible) {
    password.type = visible ? "text" : "password";
    show.textContent = visible ? "Hide" : "Show";
    show.setAttribute("aria-label", visible ? "Hide password" : "Show password");
  }

  function open(next, button) {
    opener = button;
    setMode(next);
    showPassword(false);
    // On a small screen the button sits in the open menu, so close that first.
    const menu = document.querySelector('.menu-btn[aria-expanded="true"]');
    if (menu) menu.click();
    dialog.showModal();
    (next === "signup" ? name : email).focus();
  }

  dialog.addEventListener("close", () => {
    form.reset();
    clearErrors();
    if (opener?.offsetParent) opener.focus();
  });
  dialog.addEventListener("pointerdown", (event) => {
    if (event.target === dialog) dialog.close();
  });
  document.querySelector("#account-close").addEventListener("click", () => dialog.close());
  show.addEventListener("click", () => showPassword(password.type === "password"));
  swap.addEventListener("click", () => {
    setMode(mode === "login" ? "signup" : "login");
    (mode === "signup" ? name : email).focus();
  });

  /* ---------- Talking to the server ---------- */

  async function send(action, body = {}) {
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

  function showError({ message: words, field }) {
    const input = field && form.elements[field];
    if (!input || input.disabled) {
      message.textContent = words;
      return;
    }
    document.querySelector(`#account-${field}-error`).textContent = words;
    input.setAttribute("aria-invalid", "true");
    input.focus();
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    clearErrors();
    submit.disabled = true;
    submit.textContent = "Please wait";
    try {
      const { user } = await send(mode, { name: name.value, email: email.value, password: password.value });
      showUser(user);
      dialog.close();
      [...document.querySelectorAll(".account-chip")].find((button) => button.offsetParent)?.focus();
    } catch (error) {
      showError(error);
    } finally {
      submit.disabled = false;
      submit.textContent = WORDS[mode].action;
    }
  });

  /* ---------- Buttons in the top bars ---------- */

  function button(label, className, action) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = className;
    item.textContent = label;
    item.addEventListener("click", () => action(item));
    return item;
  }

  function element(tag, className, text = "") {
    const item = document.createElement(tag);
    item.className = className;
    item.textContent = text;
    return item;
  }

  function icon(id) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `./assets/icons.svg#${id}`);
    svg.setAttribute("aria-hidden", "true");
    svg.append(use);
    return svg;
  }

  // The first letter as people read it: some scripts, such as Nepali, build one letter from several characters.
  function initial(words) {
    const first = Intl.Segmenter ? [...new Intl.Segmenter().segment(words)][0].segment : [...words][0];
    return first.toLocaleUpperCase();
  }

  function setCard(chip, open) {
    chip.setAttribute("aria-expanded", String(open));
  }

  const closeCards = () => document.querySelectorAll(".account-chip").forEach((chip) => setCard(chip, false));

  // Wide screens: a button with the name opens the card. In the small-screen menu the card is always open.
  function profile(user, area) {
    const picture = () => {
      const circle = element("span", "account-picture", initial(user.name));
      circle.setAttribute("aria-hidden", "true");
      return circle;
    };
    const [first, ...others] = user.name.split(" ");
    const label = element("span", "account-first", first);
    if (others.length && user.name.length <= 20) label.append(element("span", "account-rest", ` ${others.join(" ")}`));

    const chip = button("", "account-chip", () => setCard(chip, chip.getAttribute("aria-expanded") !== "true"));
    chip.append(picture(), label, icon("caret-down-bold"));
    chip.setAttribute("aria-label", `${user.name}, your account`);
    setCard(chip, false);

    const words = element("div", "account-words");
    words.append(element("p", "account-name", user.name), element("p", "account-email", user.email));
    const out = button("Log out", "account-out", async () => {
      out.disabled = true;
      try {
        await send("logout");
        showUser(null);
        area.querySelector(".account-in").focus();
      } catch {
        out.disabled = false;
        out.textContent = "Could not log out. Try again";
      }
    });
    const card = element("div", "account-card");
    card.append(picture(), words, out);
    // A press in the card must not close the small-screen menu around it.
    card.addEventListener("click", (event) => event.stopPropagation());
    return [chip, card];
  }

  function showUser(user) {
    document.dispatchEvent(new CustomEvent("scamshield:user", { detail: user }));
    document.querySelectorAll("[data-account]").forEach((area) => {
      if (user) {
        area.replaceChildren(...profile(user, area));
        return;
      }
      area.replaceChildren(
        button("Log in", "account-in", (item) => open("login", item)),
        button("Sign up", "account-up", (item) => open("signup", item))
      );
    });
  }

  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest("[data-account]")) closeCards();
  });
  document.addEventListener("focusin", (event) => {
    if (!event.target.closest("[data-account]")) closeCards();
  });
  document.addEventListener("keydown", (event) => {
    const chip = event.key === "Escape" && document.querySelector('.account-chip[aria-expanded="true"]');
    if (!chip) return;
    closeCards();
    chip.focus();
  });
  window.addEventListener("hashchange", closeCards);

  showUser(null);
  fetch("./api/me")
    .then((response) => (response.ok ? response.json() : {}))
    .then(({ user }) => user && showUser(user))
    .catch(() => {});
})();
