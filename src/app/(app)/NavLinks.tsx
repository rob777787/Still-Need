"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ devInbox, email }: { devInbox: boolean; email: string }) {
  const path = usePathname();
  const on = (p: string) => (path === p || (p === "/dashboard" && path.startsWith("/clients/") && path !== "/clients/new") ? "on" : undefined);
  return (
    <>
      <Link href="/dashboard" className={on("/dashboard")}>Clients</Link>
      {devInbox && <Link href="/dev/inbox" className={on("/dev/inbox")}>Dev inbox</Link>}
      <Link href="/settings" className={on("/settings")} title={email}>Settings</Link>
    </>
  );
}
