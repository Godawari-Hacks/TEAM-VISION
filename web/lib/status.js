// What the server can do right now: { engine, seconds, images, chat }.
import { useEffect } from "react";
import { get } from "./api";
import { keep, useKept } from "./kept";

export async function loadStatus() {
  const answer = await get("status");
  keep("status", { ...answer });
  return answer;
}

/** null until the server has answered. */
export const useStatus = () => useKept("status", null)[0];

/** Asks again while the video detector is still being set up. Without a server there is nothing to wait for. */
export function useStatusWatch() {
  useEffect(() => {
    let timer = 0;
    let over = false;
    async function look() {
      const answer = await loadStatus();
      if (!over && answer && !answer.engine) timer = setTimeout(look, 15_000);
    }
    look();
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, []);
}
