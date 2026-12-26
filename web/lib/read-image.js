// Reads the words in a screenshot on the visitor's own device (Tesseract, in public/vendor/tesseract).

const files = () => new URL("/vendor/tesseract/", window.location.href).href;
const SURE = 60; // Out of 100: lines the reader is less sure of are left out.
const MOST_PIXELS = 2.6e6; // A full phone screenshot; larger pictures are made smaller.
const MOST_SECONDS = 20;
const LARGEST = 64e6; // Pixels. A small file can unpack into a picture that fills the memory.

export const tooLarge = (error) => error instanceof RangeError;

async function measure(file) {
  const url = URL.createObjectURL(file);
  const probe = new Image();
  await new Promise((done) => {
    probe.onload = probe.onerror = done;
    probe.src = url;
  });
  URL.revokeObjectURL(url);
  return probe.naturalWidth * probe.naturalHeight;
}

// Small, coloured or dark screenshots read better as large black text on white.
async function prepare(file) {
  // This finds the size before the whole picture is unpacked.
  const size = await measure(file);
  if (size > LARGEST) throw new RangeError("too large");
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
    script.src = `${files()}tesseract.min.js`;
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

/** The words in a picture, or "" when the reader is not sure of any. */
export async function readPicture(file, signal) {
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
    worker = window.Tesseract.createWorker(["eng", "nep"], 1, {
      workerPath: `${files()}worker.min.js`,
      corePath: `${files()}tesseract-core-simd-lstm.wasm.js`,
      langPath: files().slice(0, -1),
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
