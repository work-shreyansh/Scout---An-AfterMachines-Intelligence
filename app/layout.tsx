import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sales Radar",
  description: "Internal B2B sales intelligence dashboard"
};

const nav = [
  ["Dashboard", "/dashboard"],
  ["Signals", "/signals"],
  ["Opportunities", "/opportunities"],
  ["Companies", "/companies"],
  ["Monitoring", "/monitoring"],
  ["Runs", "/runs"],
  ["Review", "/review"]
] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="shell">
          <aside className="sidebar">
            <Link href="/dashboard" className="brand">
              Sales Radar
            </Link>
            <nav>
              {nav.map(([label, href]) => (
                <Link key={href} href={href}>
                  {label}
                </Link>
              ))}
            </nav>
          </aside>
          <main className="main">{children}</main>
        </div>
      </body>
    </html>
  );
}
