# Quantachain Web - Architecture

Next.js + React + TypeScript web client for the Quantachain platform
(COMSATS FYP, FA23-BSE). Mirrors the modular domain naming and contracts of `quantachain-backend`.

## Directory Layout

```
src/
  app/                    Next.js App Router pages & layouts (UI-01 .. UI-10)
    auth/                 UI-01: login, register, forgot-password
    markets/              UI-02: markets & OHLCV / depth / indicators
    onchain/              UI-03: Ethereum lookup, whale transfers, cluster graph & table
    sentiment/            UI-04: Vibe Index, heatmap, news & correlation
    forecasts/            UI-05: 24h volatility forecasts, cutoff, baselines, signals
    risk/                 UI-06: risk categories, Slither scanner, alerts, blacklist
    settings/             UI-07: alerts, preferences, MFA, API keys, sessions
    research/             UI-08: multi-metric charts, bounded assistant, macro insights, exports
    trading/              UI-09: paper portfolio, order review/confirm, fills
    admin/                UI-10: separate admin console (health, sources, models, users, audit)
  components/
    layout/               AppShell, AdminShell
    ui/                   Primitives (Card, Badge, StatusPill, DataState, ConfirmDialog, SimulationBanner)
  lib/                    config, api-client, ws-client, format, theme-context, auth-context
  modules/<module>/       One package per backend module:
                          auth, market, onchain, sentiment, prediction,
                          fraud, research, trading, notifications, admin
docs/ARCHITECTURE.md      This document
```

## Module Contract

Every domain package under `src/modules/<name>/` follows a consistent shape mirroring `quantachain-backend/app/modules/<name>/`:

| File | Purpose |
|---|---|
| `types.ts` | TypeScript interfaces matching the backend Pydantic schemas (`schemas.py`). |
| `api.ts` | Typed REST client functions calling `/api/v1/<name>/*` via `apiClient`. |
| `*.tsx` | Domain-specific React components (charts, tables, forms, modals). |

## Rules & Invariants

* **Honest states (`UIR-04`, `BR-02`)**: Every view distinguishes `loading`, `empty`, `partial`, `stale`, `disconnected`, `failed`, and `unsupported` states. Never fabricate live data when the backend is unreachable.
* **Freshness (`PER-07`, `BR-09`)**: Market feeds mark `stale` if no valid event arrives for >10s. Paper order execution enforces the stricter 5s quote-age check.
* **Simulation clarity (`USE-05`, `BR-08`, `PRV-01`)**: Trading views display a persistent `SIMULATION MODE` banner and require explicit review and confirmation before submitting orders.
* **Accessibility (`USE-02`–`USE-04`)**: Green-led dark theme by default with a light theme alternative, >=4.5:1 contrast, visible focus rings, and text+icon labels alongside colours.
* **Dot-prefixed local directories**: `.docs/`, `.tests/`, `.var/`, `.cache/`, `.tmp/`, `.logs/`, `.secrets/` are git-ignored and Docker-ignored.
