import { useCallback, useEffect, useRef, useState } from "react";

/** The menu button on small screens. Give "button" and "nav" to the two elements. */
export function useMenu() {
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const nav = useRef(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const press = (event) => {
      if (button.current?.contains(event.target)) return;
      if (!nav.current?.contains(event.target) || event.target.closest("a")) setOpen(false);
    };
    const escape = (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("click", press);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", press);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return { open, close, toggle: () => setOpen(!open), button, nav };
}
