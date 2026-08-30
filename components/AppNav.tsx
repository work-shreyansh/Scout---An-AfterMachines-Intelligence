"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  ["Signals", "/signals"],
  ["Control Room", "/control-room"]
] as const;

export function AppNav() {
  const pathname = usePathname();

  return (
    <nav className="primary-nav" aria-label="Primary navigation">
      {items.map(([label, href]) => {
        const current = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-current={current ? "page" : undefined}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
