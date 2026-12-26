"use client";
import { useEffect, useRef, useState } from "react";
import { peek, useKept } from "@/lib/kept";
import { Icon } from "./Icon";

const SIGNS = [
  ["code", "Code request", "Asks for OTP or PIN", "key-fill"],
  ["link", "Fake link", "Lookalike address", "warning-fill"],
  ["prize", "Prize message", "Says you have won", "gift-fill"],
];

/** The turning globe and shield beside the analyzer. The cards light up when that sign is found. */
export function HeroVisual() {
  const [result] = useKept("result", null);
  const [turning, setTurning] = useState(false);
  const canvas = useRef(null);

  useEffect(() => {
    let gone = false;
    let stop;
    import("@/lib/hero-globe")
      .then(({ startGlobe }) => {
        if (gone) return;
        // A video check on this computer needs all its power, so the globe waits.
        stop = startGlobe(canvas.current, () => peek("busy", "") === "video");
        setTurning(true);
      })
      .catch(() => {}); // Without WebGL the shield and cards still show over a plain glow.
    return () => {
      gone = true;
      stop?.();
    };
  }, []);

  return (
    <div className={turning ? "hero-visual has-globe" : "hero-visual"} id="visual" data-level={result?.level}>
      <canvas id="globe" aria-hidden="true" ref={canvas} />
      <svg className="big-shield" viewBox="0 0 256 256" aria-hidden="true">
        <defs>
          <linearGradient id="shield-gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#22d3ee" />
            <stop offset="0.45" stopColor="#2563eb" />
            <stop offset="1" stopColor="#1e3a8a" />
          </linearGradient>
        </defs>
        <use className="shield-body" href="/assets/icons.svg#shield-fill" fill="url(#shield-gradient)" />
        <use className="shield-lock" href="/assets/icons.svg#lock-fill" x="68" y="58" width="120" height="120" />
      </svg>
      <ul className="signs" aria-label="Signs the analyzer looks for">
        {SIGNS.map(([sign, name, words, icon]) => (
          <li key={sign} data-sign={sign} className={result?.found?.some((item) => item.sign === sign) ? "found" : undefined}>
            <Icon name={icon} />
            <span>
              <b>{name}</b>
              {words}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
