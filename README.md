# Quantachain Web

Cryptocurrency research, risk monitoring, and paper trading web client for the Quantachain
final-year project (COMSATS University Islamabad, FA23-BSE). Built with Next.js, React 19,
TypeScript, and Tailwind CSS, connecting to the FastAPI + MongoDB `quantachain-backend` API
and WebSocket streams.

## Modules

| # | Module | Route | Highlights |
|---|--------|-------|------------|
| 1 | Authentication & Access Control | `/auth/*`, `/settings` | Email/password + Google/GitHub OAuth 2.0, JWT access/refresh rotation, TOTP MFA, sessions, API keys |
| 2 | Multi-Source Data Aggregation | `/`, `/markets` | Market Pulse, BTCUSDT/ETHUSDT focus, OHLCV charts, order book depth, technical indicators, live `/ws/market` feed with >10s stale detection |
| 3 | On-Chain Intelligence Engine | `/onchain` | Ethereum address/tx lookup, large-transfer filter, whale feed (`/ws/onchain`), wallet cluster graph + accessible table alternative, netflow |
| 4 | Sentiment & Geopolitical Analysis | `/sentiment` | Vibe Index (0–100), sentiment history & Pearson correlation, geopolitical heatmap, grouped news with Published vs Available times |
| 5 | AI Prediction & Forecasting | `/forecasts` | 24h realised-volatility & trajectory charts, prediction cutoff & horizon markers, model vs baseline comparison, trade signals, PDF report |
| 6 | Risk Assessment & Fraud Indicators | `/risk` | Category-separated evidence (Market, Liquidity, Concentration, Contract/Slither, Data Quality), `Not Assessed` / `Unclassified` states, DEX pair watcher, AML blacklist |
| 7 | Admin Dashboard & Monitoring | `/admin/*` | Separate admin console: system health & CPU/RAM metrics, provider rate limits, job scheduler & source controls, model pause/override/rollback, user management, hash-chained audit logs |
| 8 | Interactive Research Portal | `/research` | Multi-metric aligned charts, bounded natural-language query assistant with evidence links, macro insights, CSV/JSON snapshot export |
| 9 | Trading & Order Execution | `/trading` | Wallet-funded spot trading, Market/Limit/Stop-Loss orders with 5s stale-quote block, idempotency keys, review & confirm modal, weighted-average PnL |
| — | Custodial Wallet | `/wallets` | Per-network deposit addresses with QR-ready copy, balances, activity ledger, and withdrawal requests |

## Quick start

Requirements: Node.js 20+ (or 22+) and a running `quantachain-backend` instance (default `http://127.0.0.1:8000`).

```bash
npm install
copy .env.example .env.local          # cp on macOS/Linux
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

## Development

```bash
npm run lint                          # ESLint check
npx tsc --noEmit                      # TypeScript strict check
npm test                              # Vitest unit/component tests in .tests/
npm run build                         # Production Next.js standalone build
```

Ignored directories (`.docs/`, `.tests/`, `.var/`, `.cache/`, `.tmp/`, `.logs/`, `.secrets/`) start with a dot and are excluded from git and Docker builds.

## Deployment

```bash
docker compose up -d --build          # Next.js standalone production server on :3000
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the module contract, data flow, and naming conventions.
