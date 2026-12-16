"use client";

import { useEffect, useState } from "react";
import { Stamp } from "@/app/components/Logo";

const ROWS = [
  { label: "Logo files", file: "rosas-logo-final.svg", date: "FEB 3" },
  { label: "About us text", file: "Typed, 164 words", date: "FEB 7" },
  { label: "Photos of the bakery", file: "IMG_0412.jpg and 11 more", date: "FEB 7" },
  { label: "Opening hours", file: "Typed, 6 lines", date: "FEB 9" },
];

/** The one moving thing on the page: a client's folder filling in, each item stamped as it arrives. */
export function HeroForm() {
  const [done, setDone] = useState(1);
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setDone(ROWS.length);
    setAnimate(true);
    let n = 1;
    const t = setInterval(() => {
      n += 1;
      setDone(n);
      if (n >= ROWS.length) clearInterval(t);
    }, 1300);
    return () => clearInterval(t);
  }, []);
  const complete = done >= ROWS.length;
  return (
    <div className="hf" role="img" aria-label="A client's folder filling in, each item stamped received as it arrives">
      <div className="hf-tab">Martinez, Rosa</div>
      <div className="hf-folder">
        <div className="hf-sheet">
          <div className="hf-head">
            <div>
              <div className="hf-name">Rosa Martinez</div>
              <div className="hf-sub">Rosa&apos;s Bakery website</div>
            </div>
            <div className={`hf-status ${complete ? "ok" : ""}`}>{complete ? "All in" : `${ROWS.length - done} still missing`}</div>
          </div>
          <ol className="hf-rows">
            {ROWS.map((r, i) => {
              const isIn = i < done;
              return (
                <li key={r.label} className={isIn ? "in" : ""}>
                  <div>
                    <div className="hf-label">{r.label}</div>
                    <div className="hf-file">{isIn ? r.file : "Not yet"}</div>
                  </div>
                  {isIn ? (
                    <span className={animate && i > 0 ? "thud-host" : undefined}><Stamp date={r.date} /></span>
                  ) : (
                    <span className="flagtab">Missing</span>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="hf-foot">{complete ? "Reminders stopped on their own. Nothing left to chase." : "Next reminder goes out Thursday, automatically."}</div>
        </div>
      </div>
    </div>
  );
}
