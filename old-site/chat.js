// ScamShield chat. When the server has an Anthropic key, Claude answers what visitors type.
// Without one, or if Claude cannot be reached, it answers from the lists below.
// It uses the message check in analyzer.js, which must load first.

(() => {
  const panel = document.querySelector("#chat");
  const openButton = document.querySelector("#chat-open");
  const log = document.querySelector("#chat-log");
  const form = document.querySelector("#chat-form");
  const input = document.querySelector("#chat-input");
  const kind = document.querySelector("#chat-kind");

  let usesAI = false;
  let waiting = false;
  const history = []; // What the AI needs to understand follow-up questions.

  /* ---------- What it can say ---------- */

  const START = ["Check a message", "I lost money", "Common scams", "Check a video"];

  const EMERGENCY = {
    text: "Act quickly. The sooner you report, the better the chance of stopping a payment.",
    steps: [
      "Stop replying and send nothing more.",
      "Call 1247, then your bank or wallet. Ask them to block the payment or account.",
      "Change your passwords and turn on two-step verification.",
      "Keep screenshots, phone numbers, links and transaction IDs.",
      "Report it to the police, including the Nepal Police Cyber Bureau.",
    ],
    call: true,
    chips: ["Check a message", "Common scams"],
  };

  // The first topic that matches wins, so narrow topics come before broad ones.
  const TOPICS = [
    {
      // Victims come before the video check below: they need help, not a score.
      match: /\b(blackmail\w*|sextort\w*|nudes?|naked|mms|(private|intimate|sex\w*) (photos?|videos?|pictures?)|leak(ed|ing)?)\b|\b(fake|deep ?fake|ai)\b.*\b(video|photo|picture)s?\b.*\b(of|with|using) (me|my)\b/i,
      reply: {
        text: "I am sorry this is happening. It is not your fault. Do not pay, because paying usually leads to more demands. Do not send the video to anyone, and not to me. This private page shows you what to do next.",
        page: true,
        chips: ["Report a scam", "Common scams"],
      },
    },
    {
      match: /\b(contact|reach|call|email|phone|write to|talk to) (you|us|scamshield|your team)\b|\b(your|scamshield(['’]s)?) (contact|phone|number|email|address)\b|^contact( (info|details|number|us))?\W*$/i,
      reply: {
        text: "Email bistasuman820@gmail.com or call 9815304368. If you sent money today, call 1247 and your bank first. We never ask for your OTP, PIN or password.",
        chips: ["I lost money", "Check a message"],
      },
    },
    {
      match: /\b(check|test|scan|verify)\b.*\bvideo|\bdeep ?fakes?\b|\bai\b.*\b(video|face|voice)|\b(fake|face|real)\b.*\bvideo|\bvideo\b.*\b(fake|real|check)|भिडियो/i,
      reply: () => ({
        text: document.querySelector("#pane-video .primary").disabled
          ? "The Video tab looks for signs of AI in a video. It is not ready yet. Until then, never pay because of a video: call the person on a number you already know."
          : "Open the Video tab and choose a file. It gives a percentage for signs of AI. The score can be wrong, so still call the person on a number you already know.",
        chips: ["Open the Video tab", "Relative in trouble"],
      }),
    },
    {
      match: /\b(two|2)[- ]?(step|factor)\b|\b2fa\b|\b(strong|good|safe|make|create|choose)\b.*\bpasswords?\b/i,
      reply: {
        text: "Use a different long password for each account, such as four unrelated words. Then turn on two-step verification in the app's security settings, so a stolen password is not enough to get in.",
        chips: ["OTP and PIN", "Common scams"],
      },
    },
    {
      match: /\b(anydesk|teamviewer|remote|apk|screen ?shar\w*|share (my|your) screen)\b/i,
      reply: {
        text: "Do not install an app or share your screen because a caller asks. It lets them see your codes and control your phone. If you already did, turn off the internet, remove the app and call your bank from another phone.",
        chips: ["I lost money", "OTP and PIN"],
      },
    },
    {
      match: /\b(qr)\b/i,
      reply: {
        text: "You scan a QR code to pay, not to receive money. If someone says to scan a code and enter your PIN to get paid, it is a scam.",
        chips: ["OTP and PIN", "I lost money"],
      },
    },
    {
      match: /\b(otp|pin|cvv|passcode|password|one[- ]time)\b|ओटीपी/i,
      reply: {
        text: "Never share an OTP, PIN, CVV or password, even if the caller says they are from your bank or wallet. If you already shared one, call your bank now.",
        chips: ["I shared my code", "Check a message"],
      },
    },
    {
      match: /\bby mistake\b|\bwrong (number|account|person)\b/i,
      reply: {
        text: "If a stranger says they sent you money by mistake, do not send it back yourself. Check your balance in your own app, then ask your bank or wallet to reverse the payment.",
        chips: ["Check a message", "Report a scam"],
      },
    },
    {
      match: /\bsim\b|\bno (signal|network)\b/i,
      reply: {
        text: "If your phone suddenly loses signal, someone may have moved your number to another SIM to receive your codes. Contact your mobile company from another phone, then call your bank.",
        chips: ["I lost money", "OTP and PIN"],
      },
    },
    {
      match: /\bloans?\b/i,
      reply: {
        text: "Do not pay a fee to receive a loan. Some loan apps copy your contacts and photos, then threaten you. Borrow from a licensed bank or cooperative, and do not give an app access to your contacts.",
        chips: ["Common scams", "I lost money"],
      },
    },
    {
      match: /\b(dating|romance|marry|marriage|boyfriend|girlfriend|online (friend|love|relationship))\b/i,
      reply: {
        text: "Be careful if someone you have never met asks for money, a gift card or help with a parcel. Ask for a live video call and tell a friend about it. Never send money to a person you only know online.",
        chips: ["Parcel fee", "I lost money"],
      },
    },
    {
      match: /\b(shopping|shop|sellers?|buy(ing)?|orders?|refunds?|marketplace)\b/i,
      reply: {
        text: "Before you buy, look for a real address, old reviews and a working phone number. Choose cash on delivery and open the parcel before paying if you can. A very low price with full payment first is a warning sign.",
        chips: ["Check a message", "I lost money"],
      },
    },
    {
      match: /\b(donat\w*|charity|fundrais\w*)\b/i,
      reply: {
        text: "Find the charity yourself and give through its official website or office. Do not pay into a personal wallet or bank account from a message.",
        chips: ["Check a message", "Common scams"],
      },
    },
    {
      match: /\bmentors?\b|\b(book|hire)\b.*\b(session|teacher|expert|tutor)\b/i,
      reply: {
        text: "You can book a mentor who teaches you online safety. A 30-minute call is Rs 299, a 1-hour session is Rs 799 and one month with 4 sessions is Rs 1,999. You pay with eSewa when you book. Open Mentors in the menu. Never share your eSewa PIN or OTP. The profiles there are examples while we choose our real mentors.",
        chips: ["Common scams", "Check a message"],
      },
    },
    {
      match: /\b(recovery|compensat\w*|lawyer|agency|hire|your (service|services|fees?|price|prices|charges?))\b|\bhow much\b.*\b(you|service|help)\b/i,
      reply: {
        text: "Our recovery help prepares your reports and claims for stolen money, a misused ID, a bank account or compensation. The first look is free. After that you get one fixed price in writing and pay when the agreed work is done. Nobody can promise your money back. Open Recovery in the menu to send a request.",
        chips: ["I lost money", "Common scams"],
      },
    },
    {
      match: /\b(get|recover|return)\b.*\b(money|payment|funds)\b/i,
      reply: {
        text: "You might get it back if you act fast. Call your bank or wallet now and ask them to stop or reverse the payment, then report it. Be careful: anyone who promises your money back, or wants a fee before doing anything, is running another scam. Open Recovery in the menu if you want help with the reports.",
        call: true,
        chips: ["I lost money", "Common scams"],
      },
    },
    {
      match: /\b(hacked|hack|hacker|stolen account|locked out)\b/i,
      reply: {
        text: "Use the app's official \u201cforgot password\u201d page to get back in. Then change the password, log out of all devices and turn on two-step verification. Warn your contacts, because the scammer may ask them for money.",
        chips: ["I lost money", "Common scams"],
      },
    },
    {
      match: /\bscamshield\b|\bwhat can you do\b|\bis (it|this)\b.*\bfree\b/i,
      reply: {
        text: "ScamShield helps you check before you trust. Paste a message or link to look for warning signs, or check a video for signs of AI. It is free to use. A result with no warning signs does not prove something is safe.",
        chips: START,
      },
    },
    {
      match: /\b(phishing|links?|websites?|url|sites?)\b/i,
      reply: {
        text: "Scam links look like a known site but have changed spelling or extra words. Do not open the link. Type the address yourself, or paste the link here and I will check it.",
        chips: ["Check a message", "Common scams"],
      },
    },
    {
      match: /\b(lottery|prize|won|winner|gift|jackpot|lucky draw)\b|चिट्ठा|पुरस्कार/i,
      reply: {
        text: "You cannot win something you never entered. If they ask for a fee, tax or code before giving a prize, it is a scam.",
        chips: ["Check a message", "I lost money"],
      },
    },
    {
      match: /\b(jobs?|work from home|earn|salary|hiring|visa|abroad)\b/i,
      reply: {
        text: "Be careful with high pay for easy work. Do not pay a registration, training or visa fee to get a job. Contact the company using details from its own website.",
        chips: ["Check a message", "I lost money"],
      },
    },
    {
      match: /\b(parcel|delivery|customs|courier|package)\b/i,
      reply: {
        text: "Scammers say a parcel is held until you pay through a link. Do not use that link. Ask the courier on its official number.",
        chips: ["Check a message", "Common scams"],
      },
    },
    {
      match: /\b(relative|family|friend|brother|sister|son|daughter|mother|father|voice|new number|trouble)\b/i,
      reply: {
        text: "Voices, photos and videos can be copied. If someone you know urgently asks for money, hang up and call them on the number you already had. Ask something only they would know.",
        chips: ["Check a video", "Check a message"],
      },
    },
    {
      match: /\b(invest\w*|crypto|bitcoin|trading|forex|shares?|double your)\b/i,
      reply: {
        text: "Guaranteed or very fast profit is a warning sign. Do not send money to an app or person you met online. Ask someone you trust before you invest.",
        chips: ["Check a message", "I lost money"],
      },
    },
    {
      match: /\b(called|calls?|calling|caller|phoned)\b(?!.*\b1247\b)/i,
      reply: {
        text: "Hang up if a caller rushes you, threatens you or asks for money or a code, even if they say they are from a bank, the police or the government. Then call the office on the number from its official website or your card.",
        chips: ["OTP and PIN", "Report a scam"],
      },
    },
    {
      match: /\b(1247|report|complain|police|hotline|cyber ?bureau|helpline)\b/i,
      reply: {
        text: "Call 1247 to report a scam or fraud payment, and call your bank or wallet too. Keep screenshots, phone numbers and transaction IDs. You can also report to the Nepal Police Cyber Bureau.",
        call: true,
        chips: ["I lost money", "Check a message"],
      },
    },
    {
      match: /\b(are you|is this)\b.*\b(ai|bot|robot|human|person|real)\b|\bwho are you\b/i,
      reply: () => ({
        text: usesAI
          ? "I am an AI assistant, not a person. My answers can be wrong, so check anything important with your bank or the police."
          : "I am a simple helper, not AI and not a person. I answer from a fixed list and check messages for known warning signs, so I can miss things.",
        chips: START,
      }),
    },
    {
      match: /\b(private|privacy|save|store|data)\b/i,
      reply: () => ({
        text: usesAI
          ? "What you type is sent to Anthropic, the company behind the AI, which can store it for about 30 days. ScamShield does not save it. Never type a password, PIN or OTP here."
          : "This chat stays in your browser and is cleared when you close or reload the page. Still, never type a password, PIN or OTP here.",
        chips: START,
      }),
    },
    {
      match: /\b(common|types?|kinds?|examples?)\b.*\bscams?\b|\bscams?\b.*\b(types?|kinds?|examples?)\b|^common scams$/i,
      reply: {
        text: "Which one looks like yours?",
        chips: ["OTP and PIN", "Fake links", "Prize", "Job offer", "Parcel fee", "Relative in trouble", "Investment"],
      },
    },
    {
      match: /\b(what|define|meaning)\b.*\b(scams?|frauds?)\b/i,
      reply: {
        text: "A scam is a trick to make you give away money, codes or personal details. The scammer pretends to be someone you trust, then uses fear, hurry or a big promise so you act before you think.",
        chips: ["Common scams", "Check a message"],
      },
    },
    {
      match: /\b(how|ways?|tips?)\b.*\b(know|tell|spot|identify|recogni[sz]e|avoid|protect|prevent|stop|safe)\b|\bstay safe\b|\bscams?\b/i,
      reply: {
        text: "Watch for these signs:",
        list: ["They rush or threaten you.", "They ask for an OTP, PIN or password.", "They want a fee before you get a prize, job or loan.", "The link or phone number is not the official one."],
        after: "If you see one, stop and contact the company yourself.",
        chips: ["Check a message", "Common scams"],
      },
    },
  ];

  // "I sent you..." and "I have not paid" are not reports of a loss.
  const LOSS =
    /\b(i|we|my (mother|mom|mum|father|dad|brother|sister|wife|husband|friend|son|daughter))\b(?!.{0,20}\b(not|never|didn['’]?t|haven['’]?t)\b).{0,30}\b(paid|lost|transferred|deposited|shared|gave|clicked|(sent|send)(?! you)|got (scammed|hacked|cheated)|(was|were|been|am) (scammed|hacked|cheated))\b|\bmoney (is )?gone\b|\b(been|got) (scammed|hacked)\b|ठगियो|ठगी (भयो|गर्यो)|\bthagi (bhayo|garyo)\b/i;

  const QUESTION = /^(what|how|why|who|when|where|which|is|are|can|could|should|do|does|did|will|tell me|explain|help)\b|\?\s*$/i;

  function checkMessage(text) {
    const found = checkOddLink(text) || analyzeText(text);
    const info = LEVELS[levelFor(found)];
    const reasons = [...new Set(found.map((item) => item.reason))];
    return {
      title: info.title,
      level: levelFor(found),
      text: reasons.length ? "I found these warning signs:" : "",
      list: reasons,
      after: info.next,
      chips: reasons.length ? ["I lost money", "Check a message"] : ["Common scams", "Check a message"],
    };
  }

  function answer(text) {
    if (/^check (a|another) message$/i.test(text)) {
      return { text: "Paste the message or link here and I will look for warning signs. Remove any passwords or codes first." };
    }
    if (/^(hi|hello|hey|namaste|namaskar|नमस्ते)\b[\s!.]*$/i.test(text) || /^नमस्ते/.test(text)) {
      return { text: "Hello. What do you need help with?", chips: START };
    }
    if (/^(thanks?|thank you|dhanyabad|धन्यवाद|ok(ay)?|bye)\b/i.test(text) && text.length < 40) {
      return { text: "You are welcome. If anyone rushes you for money or a code, stop and check first.", chips: START };
    }
    if (LOSS.test(text)) return EMERGENCY;

    const topic = TOPICS.find((item) => item.match.test(text));
    const reply = topic && (typeof topic.reply === "function" ? topic.reply() : topic.reply);
    const hasLink = findLinks(text).length > 0;
    const isQuestion = QUESTION.test(text) && text.length < 120;
    // "A man told me to install AnyDesk" is a visitor's own story, not a pasted message.
    const isStory = /\b(told|asked|asks|asking|wants|called) (me|us)\b/i.test(text) && text.length < 120;
    if (reply && !hasLink && (isQuestion || isStory || text.length < 30)) return reply;
    if (hasLink || checkOddLink(text) || analyzeText(text).length || (text.length >= 60 && !isQuestion)) return checkMessage(text);
    if (reply) return reply;
    return {
      text: "I do not have an answer for that. I can check a message or link, explain common scams, or tell you what to do if you lost money.",
      chips: START,
      unknown: true,
    };
  }

  /* ---------- Chat window ---------- */

  function callLink() {
    const link = element("a", "Call 1247", "chat-call");
    link.href = "tel:1247";
    return link;
  }

  // AI answers are plain text. Lines that start with "- " or "1." become a list.
  function paragraphs(text) {
    const blocks = [];
    for (const line of text.split("\n").map((part) => part.trim()).filter(Boolean)) {
      const [, mark, item] = line.match(/^([-*\u2022]|\d+[.)])\s+(.+)/) || [];
      const words = (item || line).replaceAll("**", "");
      if (!mark) {
        blocks.push(element("p", words));
        continue;
      }
      const tag = /\d/.test(mark) ? "ol" : "ul";
      if (blocks.at(-1)?.localName !== tag) blocks.push(element(tag));
      blocks.at(-1).append(element("li", words));
    }
    return blocks;
  }

  function add(who, reply) {
    const row = element("div", "", `chat-row ${who}`);
    row.append(element("span", who === "you" ? "You:" : "Assistant:", "visually-hidden"));
    const bubble = element("div", "", "bubble");
    if (reply.title) {
      const title = element("p", "", "chat-title");
      title.append(icon(LEVELS[reply.level].icon), reply.title);
      bubble.dataset.level = reply.level;
      bubble.append(title);
    }
    if (reply.text) bubble.append(element("p", reply.text));
    const items = reply.steps || reply.list;
    if (items?.length) {
      const list = element(reply.steps ? "ol" : "ul");
      items.forEach((item) => list.append(element("li", item)));
      bubble.append(list);
    }
    if (reply.after) bubble.append(element("p", reply.after));
    if (reply.answer) bubble.append(...paragraphs(reply.answer));
    if (reply.call) bubble.append(callLink());
    if (reply.page) {
      const link = element("a", "Open the help page", "chat-call");
      link.href = "./help.html";
      bubble.append(link);
    }
    row.append(bubble);

    // Only the newest suggestions stay, so old ones are not pressed by mistake.
    log.querySelectorAll(".chips").forEach((old) => old.remove());
    if (reply.chips) {
      const chips = element("div", "", "chips");
      reply.chips.forEach((label) => {
        const chip = element("button", label);
        chip.type = "button";
        chip.addEventListener("click", () => {
          input.focus({ preventScroll: true });
          if (!waiting) send(label, true);
        });
        chips.append(chip);
      });
      row.append(chips);
    }
    log.append(row);
    // Show the start of a long answer, not its end.
    log.scrollTop = who === "helper" ? row.offsetTop - 60 : log.scrollHeight;
    return row;
  }

  function addWaiting() {
    const row = add("helper", { text: "Writing an answer" });
    row.classList.add("waiting");
    return row;
  }

  async function askAI() {
    let response;
    try {
      response = await fetch("./api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-11) }),
        signal: AbortSignal.timeout(100_000),
      });
    } catch {
      throw new Error("The AI assistant cannot answer right now.");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.answer) throw new Error(data.error || "The AI assistant cannot answer right now.");
    return data.answer;
  }

  async function sendToAI(text) {
    history.push({ role: "user", content: text });
    // After a loss every minute counts, so show the first steps without waiting for the AI.
    const lost = LOSS.test(text);
    if (lost) add("helper", { ...EMERGENCY, chips: undefined });
    waiting = true;
    const row = addWaiting();
    try {
      const reply = await askAI();
      history.push({ role: "assistant", content: reply });
      row.remove();
      showKind();
      add("helper", { answer: reply, call: !lost && reply.includes("1247") });
    } catch (error) {
      history.pop();
      row.remove();
      const simple = lost ? { chips: EMERGENCY.chips } : answer(text);
      add("helper", simple.unknown || lost ? { ...simple, text: `${error.message} Please try again in a few minutes.` } : simple);
      if (!simple.unknown && !lost) kind.textContent = "AI is busy: simple answers for now";
    } finally {
      waiting = false;
    }
  }

  function send(raw, fromChip = false) {
    const text = raw.trim();
    if (!text) return;
    if (text === "Open the Video tab") {
      setOpen(false);
      // The page must show before its tab can take the focus. home.js does the rest.
      document.documentElement.dataset.page = "analyzer";
      location.hash = "analyzer";
      selectTab($("#tab-video"), true);
      return;
    }
    add("you", { text });
    if (usesAI && !fromChip) {
      sendToAI(text);
      return;
    }
    const reply = answer(text);
    add("helper", reply);
    if (!reply.text) return;
    history.push({ role: "user", content: text }, { role: "assistant", content: reply.text });
  }

  function greet() {
    add("helper", {
      text: usesAI
        ? "Hello. Ask me anything about scams and staying safe online, in English or Nepali. I am an AI, so I can be wrong. What you type is sent to Anthropic to write the answer. Never type a password, PIN or OTP here."
        : "Hello. I can check a message, explain common scams, or help if you lost money. I am a simple helper, not AI. Never type a password, PIN or OTP here.",
      chips: START,
    });
  }

  function showKind() {
    kind.textContent = usesAI ? "AI answers. They can be wrong." : "Guided answers, not AI";
  }

  // The server says whether an AI key is saved. Without the server, the simple helper stays on.
  async function readMode() {
    try {
      const response = await fetch("./api/status");
      usesAI = response.ok && (await response.json()).chat === true;
    } catch {
      usesAI = false;
    }
    showKind();
    // Nothing asked yet: greet again, so the visitor reads the notice that fits.
    if (log.childElementCount === 1 && !waiting) {
      log.replaceChildren();
      greet();
    }
  }

  function setOpen(open) {
    panel.hidden = !open;
    openButton.setAttribute("aria-expanded", String(open));
    if (open) {
      if (!log.childElementCount) greet();
      readMode();
      // Closing forgets the scroll position, so return to the newest answer.
      log.scrollTop = log.lastElementChild.offsetTop - 60;
      input.focus({ preventScroll: true });
    }
  }

  openButton.addEventListener("click", () => setOpen(panel.hidden));
  document.querySelector("#chat-close").addEventListener("click", () => {
    setOpen(false);
    openButton.focus();
  });
  panel.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    setOpen(false);
    openButton.focus();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (waiting) return; // The typed text stays until the last answer arrives.
    send(input.value);
    input.value = "";
  });
  input.addEventListener("keydown", (event) => {
    // Enter sends; Shift+Enter adds a line. Enter that only confirms typed Nepali letters is left alone.
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    form.requestSubmit();
  });
})();
