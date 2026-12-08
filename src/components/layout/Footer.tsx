"use client";

import React from "react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center gap-2 font-bold tracking-wider text-[var(--text-primary)]">
              <span className="h-3 w-3 rotate-45 bg-[var(--accent-primary)]" aria-hidden="true" />
              <span className="text-sm">QUANTACHAIN</span>
            </Link>
            <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
              Cryptocurrency market intelligence, on-chain transfer tracking, local sentiment, volatility forecasting,
              and simulated spot trading.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">Markets</h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
              <li>
                <Link href="/markets" className="hover:text-[var(--accent-text)]">
                  Spot Markets
                </Link>
              </li>
              <li>
                <Link href="/trading" className="hover:text-[var(--accent-text)]">
                  Paper Trading
                </Link>
              </li>
              <li>
                <Link href="/forecasts" className="hover:text-[var(--accent-text)]">
                  24h Volatility Forecasts
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">Intelligence</h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
              <li>
                <Link href="/onchain" className="hover:text-[var(--accent-text)]">
                  On-Chain Transfers
                </Link>
              </li>
              <li>
                <Link href="/sentiment" className="hover:text-[var(--accent-text)]">
                  News &amp; Sentiment
                </Link>
              </li>
              <li>
                <Link href="/risk" className="hover:text-[var(--accent-text)]">
                  Contract Risk Scanner
                </Link>
              </li>
              <li>
                <Link href="/research" className="hover:text-[var(--accent-text)]">
                  Research Portal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">Account</h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
              <li>
                <Link href="/auth/login" className="hover:text-[var(--accent-text)]">
                  Log In
                </Link>
              </li>
              <li>
                <Link href="/auth/register" className="hover:text-[var(--accent-text)]">
                  Register
                </Link>
              </li>
              <li>
                <Link href="/settings" className="hover:text-[var(--accent-text)]">
                  Settings &amp; MFA
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">API &amp; Docs</h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
              <li>
                <a href="/docs" target="_blank" rel="noreferrer" className="hover:text-[var(--accent-text)]">
                  Swagger API Docs
                </a>
              </li>
              <li>
                <a href="/redoc" target="_blank" rel="noreferrer" className="hover:text-[var(--accent-text)]">
                  ReDoc Reference
                </a>
              </li>
              <li>
                <a href="/api/v1/health" target="_blank" rel="noreferrer" className="hover:text-[var(--accent-text)]">
                  System Health
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-[var(--border-subtle)] pt-6 text-[11px] text-[var(--text-muted)] sm:flex-row sm:items-center">
          <span>QuantaChain © 2026 — COMSATS University Islamabad</span>
          <span>Analytical outputs and simulated paper trades are for research purposes only, not financial advice.</span>
        </div>
      </div>
    </footer>
  );
}
