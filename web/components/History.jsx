"use client";
import { useEffect } from "react";
import { clearHistory, loadHistory, timeAgo } from "@/lib/history";
import { useKept } from "@/lib/kept";
import { LEVELS } from "@/lib/rules";
import { Icon } from "./Icon";

const NOTHING = [];

export function History() {
  const [items] = useKept("history", NOTHING);
  useEffect(loadHistory, []);

  return (
    <section className="panel history" aria-labelledby="history-title">
      <div className="history-head">
        <h2 id="history-title">
          <Icon name="clock-counter-clockwise-fill" />
          Recent analyses
        </h2>
        <button className="text-btn" type="button" id="clear-history" hidden={items.length === 0} onClick={clearHistory}>
          <Icon name="trash-fill" />
          Clear
        </button>
      </div>
      <p className="empty" id="history-empty" hidden={items.length > 0}>
        Your checks will appear here. They are saved only in this browser.
      </p>
      <ul id="history-list">
        {items.map((item) => (
          <li key={item.time} data-level={item.level}>
            <Icon name={LEVELS[item.level].icon} />
            <span className="history-text">
              <b>{item.label}</b>
              <span>{`${timeAgo(item.time)}, ${item.kind}`}</span>
            </span>
            <span className="tag">{Number.isInteger(item.percent) ? `${item.percent}% AI risk` : LEVELS[item.level].short}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
