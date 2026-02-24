import "./globals.css";
import { ReactNode } from "react";

export const metadata = {
  title: "GarageOS",
  description: "Workshop operating system",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
