"use client";
import { useEffect, useRef } from "react";
import { useKept } from "@/lib/kept";
import { LEVELS } from "@/lib/rules";
import { shownRisk } from "@/lib/verdicts";
import { Icon } from "./Icon";

/** The box under the analyzer that says what was found. */
export function Result() {
  const [result] = useKept("result", null);
  const box = useRef(null);

  // The picture check has a tall form, so its answer may sit below the screen.
  useEffect(() => {
    if (result?.scroll) box.current.scrollIntoView({ block: "nearest" });
  }, [result]);

  return (
    <div className="result" id="result" aria-live="polite" ref={box} hidden={!result} data-level={result?.level}>
      {result?.message ? <p>{result.message}</p> : null}
      {result?.found ? <Found {...result} /> : null}
      {result?.video ? <Video data={result.video} verdict={result.verdict} /> : null}
      {result?.note ? <p>{result.note}</p> : null}
    </div>
  );
}

function Heading({ level, children }) {
  return (
    <h2>
      <Icon name={LEVELS[level].icon} />
      {children}
    </h2>
  );
}

function Found({ found, level, ai }) {
  const reasons = [...new Set(found.map((item) => item.reason))];
  return (
    <>
      <Heading level={level}>{LEVELS[level].title}</Heading>
      {reasons.length > 0 ? (
        <ul>
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      ) : null}
      <p>{LEVELS[level].next}</p>
      {ai ? (
        <>
          <Score name="AI score of the picture" percent={ai.risk} />
          <p className="fine">
            The AI score can be wrong. A low score does not prove a photo is real, and edited photos can pass.
          </p>
        </>
      ) : null}
    </>
  );
}

function Video({ data, verdict }) {
  const risk = shownRisk(data);
  const { parts } = data;
  return (
    <>
      <Heading level={verdict.level}>{verdict.title}</Heading>
      <p className="risk">
        <b>{risk}%</b>
        <span>{risk > data.risk ? "AI risk score of the highest part" : "AI risk score"}</span>
      </p>
      {parts?.start === undefined ? (
        <Score name="Picture" percent={data.video} />
      ) : (
        <>
          <Score name="Picture, start" percent={parts.start} />
          <Score name="Picture, middle" percent={data.video} />
          <Score name="Picture, end" percent={parts.end ?? null} />
        </>
      )}
      <Score name="Voice" percent={data.voice} />
      <p>{verdict.next}</p>
      <p className="fine">
        {data.voice === null
          ? "Only the picture was checked, not the voice. The score shows signs of AI, not proof of a scam."
          : "The total is the higher of the two scores. It measures signs of AI, not proof of a scam."}
      </p>
    </>
  );
}

function Score({ name, percent }) {
  return (
    <div className="score">
      <span>{name}</span>
      <b>{percent === null ? "Not checked" : `${percent}%`}</b>
      {percent === null ? null : (
        <div className="track">
          <i style={{ width: `${percent}%` }} />
        </div>
      )}
    </div>
  );
}
