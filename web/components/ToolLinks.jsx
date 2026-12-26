"use client";
import Link from "next/link";
import { openTab, tryExample } from "@/lib/checker";

/** Opens the analyzer on one tab. */
export function TabLink({ tab, children }) {
  return (
    <Link href="/analyzer" onClick={() => openTab(tab)}>
      {children}
    </Link>
  );
}

/** Opens the analyzer with an example message already checked. */
export function ExampleLink({ message, about }) {
  return (
    <Link className="secondary" href="/analyzer" aria-describedby={about} onClick={() => tryExample(message)}>
      Test this message
    </Link>
  );
}
