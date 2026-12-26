// Turns the scores of the video detector into words.

// One AI part in a real video is a reason for care, not yet an alarm (see detector.py).
function oddPart({ high, parts = {} }) {
  return Object.keys(parts).find((name) => parts[name] >= high);
}

export const shownRisk = (data) => Math.max(data.risk, data.parts?.[oddPart(data)] ?? 0);

export function videoVerdict(data, asksMoney) {
  const { risk, high, caution } = data;
  const odd = oddPart(data);
  if (risk >= high) {
    return {
      level: "high",
      title: asksMoney ? "Scam alert: likely AI-made and asking for money" : "Likely AI-made",
      next: "Do not pay or share a code because of this video. Contact the person on a number you already know. If you already paid, call 1247 and your bank.",
    };
  }
  if (asksMoney || odd || risk >= caution) {
    return {
      level: "caution",
      title: asksMoney
        ? "Be careful: this video asks for money or a code"
        : odd
          ? `The ${odd} of this video looks AI-made`
          : "Some signs of AI",
      next: "Scams also use real videos. Check with the person on a number you already know before you act.",
    };
  }
  return {
    level: "none",
    title: "No strong AI signs found",
    next: "This does not prove the video is real or safe. Face swaps and new AI tools can pass this check.",
  };
}
