// The private help page. Nothing here is sent or stored: no fetch, no cookies, no browser storage.
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);

  /* ---------- Leaving fast ---------- */

  function leave() {
    // Empty the page first, because the next one can take a while on a slow connection.
    document.title = "Google";
    document.body.replaceChildren();
    document.documentElement.style.background = "#fff";
    location.replace("https://www.google.com/");
  }

  $("#exit").addEventListener("click", (event) => {
    event.preventDefault();
    leave();
  });

  let lastEscape = -Infinity;
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.repeat) return;
    if (event.timeStamp - lastEscape < 1000) leave();
    lastEscape = event.timeStamp;
  });

  /* ---------- The two questions choose the steps ---------- */

  const ask = $("#ask");
  const steps = $("#steps");
  const error = $("#ask-error");
  steps.hidden = true;

  const fits = (node, name, value) => !node.dataset[name] || node.dataset[name].split(" ").includes(value);

  function showSteps() {
    const what = ask.elements.what.value;
    const age = ask.elements.age.value;
    if (!what || !age) return false;
    steps.querySelectorAll("[data-for], [data-age]").forEach((node) => {
      node.hidden = !fits(node, "for", what) || !fits(node, "age", age);
    });
    steps.hidden = false;
    error.textContent = "";
    kind.value = { threat: "threat", scam: "account" }[what] || "private";
    minor.checked = age === "minor";
    write();
    return true;
  }

  const goTo = (title) => {
    title.focus({ preventScroll: true });
    title.closest("section").scrollIntoView();
  };

  ask.addEventListener("submit", (event) => {
    event.preventDefault();
    if (showSteps()) return goTo($("#steps-title"));
    const missing = ask.elements.what.value ? "age" : "what";
    error.textContent = missing === "what" ? "Choose what is happening." : "Choose an age, so the steps are right.";
    ask.elements[missing][0].focus();
  });
  // Once the steps are open they follow every new choice.
  ask.addEventListener("change", () => {
    error.textContent = "";
    if (!steps.hidden) showSteps();
  });

  /* ---------- The letter ---------- */

  const form = $("#letter-form");
  const to = $("#l-to");
  const kind = $("#l-kind");
  const minor = $("#l-minor");
  const paper = $("#paper");
  const copied = $("#copied");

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

  function write() {
    const police = to.value === "police";
    const app = $("#l-app").value.trim();
    const user = $("#l-user").value.trim();
    const day = $("#l-date").value;
    const links = $("#l-links").value.split("\n").map((link) => link.trim()).filter(Boolean);
    const shared = kind.value === "private" || kind.value === "fake";

    const details = [
      app && police && `App or website: ${app}`,
      user && `Account or number: ${user}`,
      day && `First seen: ${niceDate(day)}`,
      links.length && `Links:\n${links.map((link) => `- ${link}`).join("\n")}`,
    ].filter(Boolean);

    const request = police
      ? `Please register my complaint${shared ? ", find who is responsible and help me get the content removed" : " and find who is responsible"}.`
      : {
          threat: "Please act on this account, stop the content from being posted, and keep the records for the police.",
          account: "Please remove the account or advert, and keep the records for the police.",
        }[kind.value] || "Please remove it, stop it from being posted again, and keep the records for the police.";

    paper.textContent = [
      police ? "To: Cyber Bureau, Nepal Police\nBhotahiti, Kathmandu" : `To: the safety team${app ? ` at ${app}` : ""}`,
      `Subject: ${SUBJECT[kind.value]}`,
      STORY[kind.value],
      minor.checked && "The person shown is under 18. Please treat this as urgent.",
      details.join("\n"),
      request,
      minor.checked && kind.value !== "account" && "To protect the person shown, no copy of the content is attached.",
      police ? "Name:\nPhone:\nDate:\nSignature:" : "Please reply with a report number.",
    ]
      .filter(Boolean)
      .join("\n\n");
    copied.textContent = "";
  }

  form.addEventListener("input", write);
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("reset", () => setTimeout(write));

  document.querySelectorAll("[data-write]").forEach((link) =>
    link.addEventListener("click", (event) => {
      event.preventDefault();
      to.value = link.dataset.write;
      write();
      goTo($("#letter-title"));
    })
  );

  $("#copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(paper.textContent);
      copied.textContent = "Copied. Paste it into the report.";
    } catch {
      getSelection().selectAllChildren(paper);
      copied.textContent = "Press Ctrl+C to copy the marked text.";
    }
  });
  $("#print").addEventListener("click", () => window.print());

  const today = new Date();
  $("#l-date").max = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
  write();
})();
