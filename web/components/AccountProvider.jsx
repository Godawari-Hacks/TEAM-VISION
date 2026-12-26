"use client";
// Who is logged in, for every page. The server part is accounts.py.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { get, send } from "@/lib/api";
import { fillOwnDetails } from "@/lib/requests";
import { AccountDialog } from "./AccountDialog";

const Account = createContext(null);
export const useAccount = () => useContext(Account);

export function AccountProvider({ children }) {
  const [user, setUser] = useState(null);
  const [inbox, setInbox] = useState(null); // { cases, accounts }, only for the owner.
  const [mode, setMode] = useState(null); // "login" or "signup" while the window is open.
  const known = useRef(null);

  const loadInbox = useCallback(async () => {
    const saved = await get("cases");
    if (saved) setInbox(saved.cases ? { cases: saved.cases, accounts: saved.accounts || [] } : null);
  }, []);

  // At the start, and after every log in and log out.
  const showUser = useCallback(
    (next) => {
      fillOwnDetails(next, known.current);
      known.current = next;
      setUser(next);
      if (next) loadInbox();
      else setInbox(null);
    },
    [loadInbox]
  );

  useEffect(() => {
    let over = false;
    get("me").then((answer) => !over && answer?.user && showUser(answer.user));
    return () => {
      over = true;
    };
  }, [showUser]);

  const logOut = useCallback(async () => {
    await send("logout");
    flushSync(() => showUser(null));
  }, [showUser]);

  const changeCase = useCallback(async (code, status) => {
    const { cases } = await send("case-change", { code, status });
    flushSync(() => setInbox((old) => old && { ...old, cases }));
  }, []);

  const value = useMemo(
    () => ({ user, inbox, loadInbox, logOut, changeCase, open: setMode }),
    [user, inbox, loadInbox, logOut, changeCase]
  );

  return (
    <Account.Provider value={value}>
      {children}
      <AccountDialog mode={mode} setMode={setMode} onUser={showUser} />
    </Account.Provider>
  );
}
