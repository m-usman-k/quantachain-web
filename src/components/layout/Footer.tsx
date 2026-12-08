"use client";

import React from "react";
import Link from "next/link";
import { QuantaChainLogo } from "@/components/brand/QuantaChainLogo";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[var(--border-subtle)]" style={{ background: "var(--gradient-rail)" }}>
      <div className="mx-auto max-w-[1280px] px-4 py-12 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link href="/" className="inline-flex items-center text-[var(--text-primary)]">
              <QuantaChainLogo size={30} />
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[var(--text-muted)]">
              Cryptocurrency market intelligence, on-chain transfer tracking, local sentiment, volatility forecasting,
              and simulated spot trading.
            </p>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-primary)]">Platform</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[var(--text-muted)]">
              <li>
                <Link href="/markets" className="hover:text-[var(--accent-text)]">
                  Markets
                </Link>
              </li>
              <li>
                <Link href="/trading" className="hover:text-[var(--accent-text)]">
                  Paper Trading
                </Link>
              </li>
              <li>
                <Link href="/onchain" className="hover:text-[var(--accent-text)]">
                  On-Chain
                </Link>
              </li>
              <li>
                <Link href="/forecasts" className="hover:text-[var(--accent-text)]">
                  Forecasts
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-primary)]">Account</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[var(--text-muted)]">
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
              <li>
                <Link href="/admin" className="hover:text-[var(--accent-text)]">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-primary)]">Developers</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[var(--text-muted)]">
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

        <div className="sp-mono mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--border-subtle)] pt-6 text-[11px] text-[var(--text-muted)] sm:flex-row sm:items-center">
          <span>QuantaChain © 2026 — COMSATS University Islamabad</span>
          <span>Analytical outputs and simulated paper trades are for research purposes only.</span>
        </div>
      </div>
    </footer>
  );
}
