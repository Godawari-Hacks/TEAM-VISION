"use client";
// First screen: the 3D globe. Enter Now flies into it and then opens the analyzer.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useMenu } from "@/lib/menu";
import { AccountArea } from "./AccountArea";
import { Icon, LogoMark } from "./Icon";

const FLIGHT_MS = 1800;
const LINKS = [
  ["/features", "Features", "shield-check-fill"],
  ["/recovery", "Recovery", "handshake-fill"],
  ["/mentors", "Mentors", "chalkboard-teacher-fill"],
  ["/about", "About", "info-fill"],
];

export function Splash() {
  const router = useRouter();
  const menu = useMenu();
  const canvas = useRef(null);
  const scene = useRef(null);
  const timer = useRef(0);
  const [entering, setEntering] = useState(false);

  // Three.js loads after the words and buttons, so Enter Now works even if the 3D library cannot load.
  useEffect(() => {
    let gone = false;
    import("@/lib/scene")
      .then(({ startScene }) => {
        if (!gone) scene.current = startScene(canvas.current);
      })
      .catch(() => {}); // Without WebGL the words and buttons still show.
    // Fetch the fonts of the next pages early, so their text does not change shape when it appears.
    document.fonts.load("400 1rem Lato");
    document.fonts.load("700 1rem Lato");
    return () => {
      gone = true;
      clearTimeout(timer.current);
      scene.current?.stop();
      scene.current = null;
    };
  }, []);

  function fly(event) {
    // Ctrl, Cmd, Shift and Alt clicks keep their normal browser behaviour.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (entering) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const length = calm ? 250 : FLIGHT_MS;
    setEntering(true);
    if (!calm) scene.current?.fly(length);
    timer.current = setTimeout(() => router.push("/analyzer"), length);
  }

  return (
    <div className={entering ? "splash is-entering" : "splash"} id="home">
      <header className="splash-bar">
        <h1 className="splash-logo">
          <LogoMark />
          <span>
            Scam<b>Shield</b>
          </span>
        </h1>
        <button
          className="splash-menu"
          type="button"
          aria-expanded={menu.open}
          aria-controls="splash-nav"
          aria-label="Menu"
          ref={menu.button}
          onClick={menu.toggle}
        >
          <Icon name="list-bold" />
        </button>
        <nav id="splash-nav" aria-label="Main" ref={menu.nav}>
          <Link href="/" aria-current="page">
            <Icon name="house-fill" />
            Home
          </Link>
          {LINKS.map(([href, name, icon]) => (
            <Link href={href} key={href}>
              <Icon name={icon} />
              {name}
            </Link>
          ))}
          <AccountArea closeMenu={menu.close} />
        </nav>
        <Link className="scan-btn" href="/analyzer" onClick={fly}>
          Scan Now
          <Icon name="arrow-right-bold" />
        </Link>
      </header>
      <div className="splash-words">
        <h2>
          <span>
            Cyber <b>Security</b>
          </span>
          <span className="and">and</span>
          <span>
            Digital <b>Safety</b>
          </span>
        </h2>
        <p>Stay Safe. Stay Smart. Stay Secure.</p>
      </div>
      <Link className="enter-btn" href="/analyzer" onClick={fly} draggable={false}>
        Enter Now
        <Icon name="arrow-right-bold" />
      </Link>
      <div className="veil" aria-hidden="true" />
      <canvas id="cyber-canvas" role="img" aria-label="A masked, hooded figure holding a glowing blue globe" ref={canvas} />
    </div>
  );
}
