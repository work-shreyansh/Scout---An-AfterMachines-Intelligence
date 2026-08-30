import type { Metadata } from "next";
import Link from "next/link";
import { AppNav } from "@/components/AppNav";
import "./globals.css";

export const metadata: Metadata = {
  title: "Scout by Aftermachines",
  description: "Find companies with problems worth automating."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="app-header">
          <div className="app-header-inner">
            <Link href="/signals" className="brand" aria-label="Scout signals">
              <span>Scout</span>
              <small>Aftermachines</small>
            </Link>
            <AppNav />
          </div>
        </header>
        <main className="main">{children}</main>
      </body>
    </html>
  );
}
