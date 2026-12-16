"use client";

export function PrintButton() {
  return <button type="button" className="mk-btn mk-btn-quiet mk-btn-sm no-print" onClick={() => window.print()}>Print or save as PDF</button>;
}
