import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/lib/theme-context";
import { AuthProvider } from "@/lib/auth-context";

export const metadata: Metadata = {
  title: "QuantaChain | Cryptocurrency Research & Risk Monitoring",
  description:
    "Unified cryptocurrency research, on-chain intelligence, local sentiment analysis, 24h volatility forecasting, risk monitoring, and paper trading.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Anybody:wght@500;600;700;800&family=Azeret+Mono:wght@400;500;600&family=Hanken+Grotesk:wght@400;500;600;700&family=Prosto+One&display=swap"
        />
        <style>{`:root{--font-heading:"Anybody",sans-serif;--font-body:"Hanken Grotesk",sans-serif;--font-mono:"Azeret Mono",monospace;--font-logo:"Prosto One",sans-serif;}`}</style>
      </head>
      <body>
        <ThemeProvider>
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
