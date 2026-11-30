import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/lib/theme-context";
import { AuthProvider } from "@/lib/auth-context";

export const metadata: Metadata = {
  title: "QuantaChain — Cryptocurrency Research & Risk Monitoring",
  description:
    "Unified cryptocurrency research, on-chain intelligence, local sentiment analysis, 24h volatility forecasting, risk monitoring, and paper trading.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
