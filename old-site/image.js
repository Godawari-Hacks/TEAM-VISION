// Image tab: reads the words in a screenshot on the visitor's own device (Tesseract, in vendor/tesseract),
// then looks for the same warning signs as the Message tab. Uses the helpers in analyzer.js.

(() => {
  const form = document.querySelector("#pane-image");
  const picker = document.querySelector("#image");
  const preview = document.querySelector("#image-preview");
  const wordsRow = document.querySelector("#image-words-row");
  const words = document.querySelector("#image-words");
  const button = form.querySelector(".primary");
  const label = button.querySelector("span");
  const FILES = new URL("./vendor/tesseract/", document.baseURI).href;
  const SURE = 60; // Out of 100: lines the reader is less sure of are left out.
  const MOST_PIXELS = 2.6e6; // A full phone screenshot; larger pictures are made smaller.
  const MOST_SECONDS = 20;
  const MOST_BYTES = 15 * 1024 * 1024;
  const LARGEST = 64e6; // Pixels. A small file can unpack into a picture that fills the memory.
  const askAI = document.querySelector("#image-ai");
  let chosen = null; // The picture that is waiting to be read.
  let ai = null; // The AI score of that picture, if the visitor asked for it.

  /* ---------- Choosing a picture ---------- */

  function choose(file) {
    clearResult();
    chosen = null;
    ai = null;
    URL.revokeObjectURL(preview.src);
    preview.hidden = true;
    wordsRow.hidden = true;
    words.value = "";
    label.textContent = "Check Image";
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif|bmp|avif)$/.test(file.type) || file.size > MOST_BYTES) {
      showMessage("Choose a JPG, PNG or WEBP picture smaller than 15 MB.");
      return;
    }
    chosen = file;
    preview.src = URL.createObjectURL(file);
    preview.hidden = false;
  }

  picker.addEventListener("change", () => choose(picker.files[0]));

  document.addEventListener("paste", (event) => {
    const file = [...(event.clipboardData?.files || [])].find((item) => item.type.startsWith("image/"));
    if (!file || form.hidden || !form.offsetParent || document.querySelector("dialog[open]")) return;
    event.preventDefault();
    picker.value = "";
    choose(file);
  });

  askAI.addEventListener("change", () => {
    // The words are read in the browser, but the AI check runs on the server.
    document.querySelector("#image-note").textContent = askAI.checked
      ? "Photo goes to our server, then is deleted"
      : "Read on your device, not uploaded";
    // A new choice needs a new check, not only another look at the words.
    ai = null;
    wordsRow.hidden = true;
    clearResult();
    label.textContent = "Check Image";
  });

  async function checkAI(file, signal) {
    const response = await fetch("./api/check-image", {
      method: "POST",
      headers: { "Content-Type": file.type },
      body: file,
      signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error);
    return data;
  }

  /* ---------- Reading ---------- */

  // Small, coloured or dark screenshots read better as large black text on white.
  async function prepare(file) {
    // The preview already knows the size, before the whole picture is unpacked.
    if (!preview.complete) await new Promise((done) => ["load", "error"].forEach((name) => preview.addEventListener(name, done, { once: true })));
    if (preview.naturalWidth * preview.naturalHeight > LARGEST) throw new RangeError("too large");
    const picture = await createImageBitmap(file);
    const { width, height } = picture;
    const scale = Math.min(Math.max(1, 1200 / width), 3, Math.sqrt(MOST_PIXELS / (width * height)));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.fillStyle = "#fff"; // Behind see-through pictures.
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();

    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = image;
    let total = 0;
    for (let i = 0; i < data.length; i += 4) {
      const light = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
      data[i] = data[i + 1] = data[i + 2] = light;
      total += light;
    }
    if (total / (data.length / 4) < 110) {
      for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = 255 - data[i];
    }
    context.putImageData(image, 0, 0);
    return canvas;
  }

  let library = null;
  function loadLibrary() {
    library ??= new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `${FILES}tesseract.min.js`;
      script.onload = resolve;
      script.onerror = () => {
        library = null;
        script.remove();
        reject(new Error("no reader"));
      };
      document.head.append(script);
    });
    return library;
  }

  async function read(file, signal) {
    let worker = null;
    let timer = 0;
    let over = false;
    // Detailed photos can keep the reader busy for minutes, and a stopped reader never answers.
    const stopped = new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(new Error("stopped")));
      timer = setTimeout(() => reject(new Error("too slow")), MOST_SECONDS * 1000);
    });
    const work = async () => {
      const [canvas] = await Promise.all([prepare(file), loadLibrary()]);
      worker = Tesseract.createWorker(["eng", "nep"], 1, {
        workerPath: `${FILES}worker.min.js`,
        corePath: `${FILES}tesseract-core-simd-lstm.wasm.js`,
        langPath: FILES.slice(0, -1),
        workerBlobURL: false,
        cacheMethod: "none",
      });
      const reader = await worker;
      if (over) return "";
      const { data } = await reader.recognize(canvas, {}, { text: true, blocks: true });
      // In a photo without writing the reader still guesses letters, but it is not sure of them.
      return (data.blocks || [])
        .flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines))
        .filter((line) => line.confidence >= SURE)
        .map((line) => line.text.trim())
        .join("\n");
    };
    try {
      return await Promise.race([work(), stopped]);
    } finally {
      over = true;
      clearTimeout(timer);
      // Closing the reader gives its memory back.
      worker?.then((opened) => opened.terminate()).catch(() => {});
    }
  }

  // A screenshot breaks sentences over several lines, and the first letter of OTP is often misread.
  const tidy = (text) => text.replace(/[ \t]*\n[ \t]*/g, " ").replace(/\b[0O]TP\b/gi, "OTP").replace(/[ओऔ]टीपी/g, "ओटीपी");
  const hasWords = (text) => (text.match(/[a-z]{3,}|[\u0900-\u097f]{2,}/gi) || []).length >= 3;

  function judge() {
    const text = tidy(words.value.trim());
    if (!text && !ai) {
      showMessage("Type the words from the picture first.");
      words.focus();
      return;
    }
    const found = analyzeText(text);
    // An AI-made picture is a reason for care, but on its own it is not proof of a scam.
    if (ai && ai.risk >= ai.caution) {
      found.push({ weight: 2, reason: ai.risk >= ai.high ? "The picture looks AI-made" : "The picture has some signs of AI" });
    }
    const level = showResult(found);
    if (ai) {
      resultBox.append(
        scoreRow("AI score of the picture", ai.risk),
        element("p", "The AI score can be wrong. A low score does not prove a photo is real, and edited photos can pass.", "fine")
      );
    }
    remember(text || "Photo", "image", level);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (runningCheck) return;
    if (!wordsRow.hidden) {
      judge();
      resultBox.scrollIntoView({ block: "nearest" });
      return;
    }
    if (!chosen) {
      showMessage("Choose a picture first.");
      picker.focus();
      return;
    }
    showMessage(
      askAI.checked
        ? "Checking your picture. This takes about half a minute."
        : "Reading the words in your picture. This takes a few seconds."
    );
    const check = (runningCheck = new AbortController());
    label.textContent = "Reading…";
    button.setAttribute("aria-disabled", "true");
    let text = "";
    let problem = "";
    try {
      text = await read(chosen, check.signal);
      if (!hasWords(text)) problem = "No clear words were found in this picture. Type the words below, then check again.";
    } catch (error) {
      problem =
        error instanceof RangeError
          ? "This picture is too large to open safely. Type its words below, or try a screenshot of it."
          : "This picture could not be read. Type its words below, then check again.";
    }
    let failed = "";
    if (askAI.checked && !check.signal.aborted) {
      try {
        ai = await checkAI(chosen, check.signal);
      } catch (error) {
        failed = (!(error instanceof TypeError) && error.message) || "The AI check could not connect.";
      }
    }
    button.removeAttribute("aria-disabled");
    if (check.signal.aborted) {
      if (wordsRow.hidden) label.textContent = "Check Image";
      return;
    }
    runningCheck = null;
    label.textContent = "Check Words Again";
    words.value = problem ? "" : text;
    wordsRow.hidden = false;
    if (problem && !ai) showMessage(problem);
    else judge();
    if (failed) resultBox.append(element("p", failed));
    resultBox.scrollIntoView({ block: "nearest" });
  });
})();
