import type { ReactNode } from "react";
import Link from "next/link";
import "./globals.css";

export const metadata = {
  title: "GarageOS",
  description: "Workshop operating system",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <main>
          <header className="card" style={{ marginBottom: 14, padding: "12px 16px" }}>
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <Link href="/" style={{ fontFamily: "Space Grotesk, Inter, sans-serif", fontWeight: 700 }}>
                GarageOS
              </Link>
              <div className="row" style={{ gap: 8 }}>
                <Link href="/register" className="btn secondary">
                  Register
                </Link>
                <Link href="/login" className="btn primary">
                  Login
                </Link>
              </div>
            </div>
          </header>
          {children}
        </main>
      </body>
    </html>
  );
}
