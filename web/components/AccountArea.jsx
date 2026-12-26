"use client";
// Log in and Sign up in the top bar, or the visitor's name once they are logged in.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAccount } from "./AccountProvider";
import { Icon } from "./Icon";

// The first letter as people read it: some scripts, such as Nepali, build one letter from several characters.
function initial(words) {
  const first = Intl.Segmenter ? [...new Intl.Segmenter().segment(words)][0].segment : [...words][0];
  return first.toLocaleUpperCase();
}

const Picture = ({ name }) => (
  <span className="account-picture" aria-hidden="true">
    {initial(name)}
  </span>
);

/** closeMenu closes the small-screen menu that this sits in. */
export function AccountArea({ closeMenu }) {
  const { user, open } = useAccount();
  const area = useRef(null);
  const start = (mode) => {
    closeMenu();
    open(mode);
  };

  return (
    <div data-account="" ref={area}>
      {user ? (
        <Profile user={user} area={area} closeMenu={closeMenu} />
      ) : (
        <>
          <button type="button" className="account-in" onClick={() => start("login")}>
            Log in
          </button>
          <button type="button" className="account-up" onClick={() => start("signup")}>
            Sign up
          </button>
        </>
      )}
    </div>
  );
}

// Wide screens: a button with the name opens the card. In the small-screen menu the card is always open.
function Profile({ user, area, closeMenu }) {
  const { inbox, loadInbox, logOut } = useAccount();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState("");
  const chip = useRef(null);
  const [first, ...others] = user.name.split(" ");

  useEffect(() => {
    if (!open) return;
    const outside = (event) => !area.current?.contains(event.target) && setOpen(false);
    const escape = (event) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      chip.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, area]);

  async function leave() {
    const here = area.current;
    setLeaving("busy");
    try {
      await logOut();
      here?.querySelector(".account-in")?.focus();
    } catch {
      setLeaving("failed");
    }
  }

  return (
    <>
      <button
        type="button"
        className="account-chip"
        ref={chip}
        aria-expanded={open}
        aria-label={`${user.name}, your account`}
        onClick={() => setOpen(!open)}
      >
        <Picture name={user.name} />
        <span className="account-first">
          {first}
          {others.length > 0 && user.name.length <= 20 ? <span className="account-rest">{` ${others.join(" ")}`}</span> : null}
        </span>
        <Icon name="caret-down-bold" />
      </button>
      <div className="account-card">
        <Picture name={user.name} />
        <div className="account-words">
          <p className="account-name">{user.name}</p>
          <p className="account-email">{user.email}</p>
        </div>
        {inbox ? (
          <Link
            className="account-data"
            href="/admin"
            onClick={() => {
              setOpen(false);
              closeMenu();
              loadInbox();
            }}
          >
            Open Admin
          </Link>
        ) : null}
        <button type="button" className="account-out" disabled={leaving === "busy"} onClick={leave}>
          {leaving === "failed" ? "Could not log out. Try again" : "Log out"}
        </button>
      </div>
    </>
  );
}
