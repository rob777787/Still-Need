import Link from "next/link";

/** A file folder with a check on its front: the folder is done. */
export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 28 24" width={size} height={(size * 24) / 28} aria-hidden focusable="false">
      <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3h6.2l2.6 3H23.5A2.5 2.5 0 0 1 26 8.5v11a2.5 2.5 0 0 1-2.5 2.5h-19A2.5 2.5 0 0 1 2 19.5z" fill="var(--manila)" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M8.5 14l3.6 3.6L19.5 10" fill="none" stroke="var(--stamp)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className={`logo${light ? " light" : ""}`} aria-label="Still Need home">
      <LogoMark />
      <span>Still Need</span>
    </Link>
  );
}

/** The rubber stamp a document gets when it comes in. */
export function Stamp({ date, label = "Received", big = false }: { date?: string; label?: string; big?: boolean }) {
  return (
    <span className={`stamp${big ? " big" : ""}`} aria-label={date ? `${label} ${date}` : label}>
      <span className="stamp-word">{label}</span>
      {date && <span className="stamp-date">{date}</span>}
    </span>
  );
}

export function stampDate(d: Date | null | undefined): string | undefined {
  if (!d) return undefined;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toUpperCase();
}
