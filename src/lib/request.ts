import { headers } from "next/headers";

/** Best-effort client IP for rate limiting. Behind a proxy, set TRUST_PROXY=1. */
export function ipFromHeaders(h: Headers): string {
  if (process.env.TRUST_PROXY === "1" || process.env.NODE_ENV !== "production") {
    const fwd = h.get("x-forwarded-for");
    if (fwd) return fwd.split(",")[0].trim();
    const real = h.get("x-real-ip");
    if (real) return real;
  }
  return "unknown";
}

export async function currentIp(): Promise<string> {
  return ipFromHeaders(await headers());
}

/** Production only: true when the request reached us over plain HTTP. */
export function isPlainHttp(h: Headers): boolean {
  if (process.env.NODE_ENV !== "production") return false;
  return (h.get("x-forwarded-proto") ?? "https") === "http";
}
