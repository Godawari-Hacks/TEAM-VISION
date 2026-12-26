"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMenu } from "@/lib/menu";
import { AccountArea } from "./AccountArea";
import { Icon, LogoMark } from "./Icon";

const LINKS = [
  ["/", "Home", "house-fill"],
  ["/analyzer", "Analyzer", "shield-check-fill"],
  ["/library", "Scam Library", "book-open-fill"],
  ["/recovery", "Recovery", "handshake-fill"],
  ["/mentors", "Mentors", "chalkboard-teacher-fill"],
  ["/features", "Features", "lightning-fill"],
  ["/about", "About", "info-fill"],
];

export function SiteHeader() {
  const path = usePathname();
  const menu = useMenu();

  function skip(event) {
    event.preventDefault();
    document.querySelector(".page h1")?.focus();
  }

  return (
    <>
      <a className="skip-link" href="#main" onClick={skip}>
        Skip to the page
      </a>
      <header className="topbar">
        <Link className="logo" href="/" aria-label="ScamShield home">
          <LogoMark />
          <span>
            <span className="logo-name">
              Scam<b>Shield</b>
            </span>
            <span className="logo-line">See the Threat. Stop the Risk.</span>
          </span>
        </Link>
        <button
          className="menu-btn"
          type="button"
          aria-expanded={menu.open}
          aria-controls="site-nav"
          aria-label="Menu"
          ref={menu.button}
          onClick={menu.toggle}
        >
          <Icon name="list-bold" />
        </button>
        <nav id="site-nav" aria-label="Main" className={menu.open ? "open" : undefined} ref={menu.nav}>
          {LINKS.map(([href, name, icon]) => (
            <Link href={href} key={href} aria-current={href === path ? "page" : undefined}>
              <Icon name={icon} />
              {name}
            </Link>
          ))}
          <AccountArea closeMenu={menu.close} />
        </nav>
        <a className="hotline" href="tel:1247">
          <Icon name="siren-fill" />
          Call 1247
        </a>
      </header>
    </>
  );
}
