import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Scout by Aftermachines",
  description: "Find companies with problems worth automating."
};

const nav = [
  ["Dashboard", "/dashboard"],
  ["Signals", "/signals"],
  ["Opportunities", "/opportunities"],
  ["Control Room", "/control-room"],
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
              <span>Scout</span>
              <small>by Aftermachines</small>
            </Link>
            <p className="brand-line">Find companies with problems worth automating.</p>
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
