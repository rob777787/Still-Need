import Link from "next/link";

/** A proposal page with its blue band. */
export function LogoMark({ light }: { light?: boolean }) {
  return (
    <svg viewBox="0 0 22 28" width={21} height={27} aria-hidden focusable="false">
      <rect x="1" y="1" width="20" height="26" rx="2" fill="#fff" stroke={light ? "#fff" : "#10202e"} strokeWidth="2" />
      <path d="M1 7h20v7H1z" fill={light ? "#10202e" : "#1b62a8"} />
      <path d="M5 18.5h12M5 22.5h8" stroke="#10202e" strokeWidth="2" />
    </svg>
  );
}

export function Logo({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className={`logo${light ? " light" : ""}`} aria-label="Still Need home">
      <LogoMark light={light} />
      <span>Still Need</span>
    </Link>
  );
}
