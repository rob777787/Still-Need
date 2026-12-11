"use client";

import { useEffect, useState } from "react";

const ROWS = [
  { label: "W-2", file: "W2-Acme-Corp.pdf", start: true },
  { label: "1099-INT", file: "IMG_2231.jpg", start: false },
  { label: "1098 mortgage interest", file: "1098-Wells.pdf", start: false },
  { label: "Photo ID", file: "license.heic", start: false },
];

/** The one moving thing on the page: a client's list filling in, the way it does in the product. */
export function HeroForm() {
  const [done, setDone] = useState(1);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return setDone(ROWS.length);
    let n = 1;
    const t = setInterval(() => {
      n += 1;
      setDone(n);
      if (n >= ROWS.length) clearInterval(t);
    }, 1100);
    return () => clearInterval(t);
  }, []);
  const complete = done >= ROWS.length;
  return (
    <div className="hf" role="img" aria-label="A client's document list filling in as they upload each document">
      <div className="hf-head">
        <div>
          <div className="hf-name">Maria Lopez</div>
          <div className="hf-sub">Tax year 2026</div>
        </div>
        <div className={`hf-status ${complete ? "ok" : ""}`}>{complete ? "Complete" : `${ROWS.length - done} missing`}</div>
      </div>
      <ol className="hf-rows">
        {ROWS.map((r, i) => {
          const isIn = i < done;
          return (
            <li key={r.label} className={isIn ? "in" : ""}>
              <span className="hf-box" aria-hidden>{isIn ? "✓" : ""}</span>
              <span className="hf-label">{r.label}</span>
              <span className="hf-file">{isIn ? r.file : "Not yet"}</span>
            </li>
          );
        })}
      </ol>
      <div className="hf-foot">{complete ? "Reminders stopped. Nothing left to chase." : "Next reminder in 3 days"}</div>
    </div>
  );
}
