import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "APEX LIVE — Motorsport Telemetry & Historical Replay",
  description:
    "Historical Formula 1 telemetry replay and analysis dashboard powered by OpenF1.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <meta name="darkreader-lock" />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#0b0d11] text-[#f3f5f8] antialiased selection:bg-sky-500/30 selection:text-sky-100"
      >
        {children}
      </body>
    </html>
  );
}
