import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DriftRadar — Change monitoring, without the noise",
  description: "Know when the websites and APIs you rely on change. Clear history, useful alerts, and uptime signals in one place.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" style={{ colorScheme: "dark" }}>
      <body>{children}</body>
    </html>
  );
}
