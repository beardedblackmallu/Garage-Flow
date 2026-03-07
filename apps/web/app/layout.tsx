import type { ReactNode } from "react";
import "./globals.css";
import { AppHeader } from "../components/AppHeader";

export const metadata = {
  title: "GarageOS",
  description: "Workshop operating system",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <main>
          <AppHeader />
          {children}
        </main>
      </body>
    </html>
  );
}
