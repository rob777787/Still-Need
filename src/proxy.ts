import { NextResponse, type NextRequest } from "next/server";

/** Production: HTTPS only. Behind a TLS-terminating proxy, the original scheme is in x-forwarded-proto. */
export function proxy(req: NextRequest) {
  if (process.env.NODE_ENV !== "production") return NextResponse.next();
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
  if (proto === "http") {
    const url = req.nextUrl.clone();
    url.protocol = "https:";
    url.port = "";
    return NextResponse.redirect(url, 308);
  }
  const res = NextResponse.next();
  res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  return res;
}

export const config = {
  // The upload route is left out so its body streams straight to the handler,
  // which refuses plain HTTP itself (see requireHttps).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/c/).*)"],
};
