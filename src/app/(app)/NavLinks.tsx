"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ devInbox, owner }: { devInbox: boolean; owner: boolean }) {
  const path = usePathname();
  const on = (p: string) => (path.startsWith(p) ? "on" : undefined);
  return (
    <>
      {owner && <Link href="/desk" className={on("/desk")}>Desk</Link>}
      <Link href="/dashboard" className={on("/dashboard") ?? on("/jobs")}>Jobs</Link>
      {devInbox && <Link href="/dev/inbox" className={on("/dev/inbox")}>Dev inbox</Link>}
      <Link href="/settings" className={on("/settings")}>Settings</Link>
    </>
  );
}
