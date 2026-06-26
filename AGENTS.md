# Studio Finance — Agent Guide

## Stack

React 19 + TypeScript 6 + Vite 8 + Tailwind CSS 4 + Supabase.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | `tsc -b && vite build` (typecheck first, then bundle) |
| `npm run lint` | ESLint flat config (`eslint .`) |

No tests exist in this repo. No formatter is configured.

## TypeScript quirks

- `verbatimModuleSyntax: true` — must use `import type` for type-only imports.
- `erasableSyntaxOnly: true` — no enums, no `namespace`.
- `noUnusedLocals` / `noUnusedParameters` — both on.

## Tailwind v4

- No `tailwind.config.ts` or PostCSS config. Configured via the `@tailwindcss/vite` plugin and `@import "tailwindcss"` + `@custom-variant dark` in `src/index.css`.
- Dark mode toggled by adding/removing `.dark` class on `<html>`.

## Architecture

```
src/
├── main.tsx              # entrypoint
├── App.tsx               # root component with all state/tabs
├── supabase.config.ts    # Supabase URL + anon key (committed)
├── lib/supabase.ts       # Supabase client singleton
├── types/index.ts        # Transaction, FixedTransaction, Currency, categories, rates
├── hooks/
│   ├── useSupabaseTransactions.ts  # all CRUD + summary queries
│   ├── useExchangeRates.ts         # daily USD→IDR rate from open.er-api.com
│   └── useTheme.ts                 # dark/light toggle
├── components/           # 14 UI components
└── utils/
    ├── formatters.ts     # currency/date formatting
    └── password.ts       # local SHA-256 password auth (localStorage)
```

## Database (Supabase)

Two tables: `transactions` and `fixed_transactions`. Full schema and example queries in `api.md`.

- All queries filter by `profile_name`. Always include this filter.
- `fixed_id` on `transactions` links to `fixed_transactions` (for recurring monthly entries).
- Migration SQL in `migration.sql`.
- The Supabase anon key and URL are committed in `src/supabase.config.ts` and `api.md`.

## Key conventions

- **Three currencies**: `IDR`, `USD`, `USDT`. `CURRENCY_RATES` in `types/index.ts` maps USD→16500, USDT→16500, IDR→1. Live rate fetched daily from `open.er-api.com` and cached in localStorage.
- **"Balance Move"** category is hidden by default (checkbox to toggle). The filter `t.category !== 'Balance Move'` is applied in many places.
- **Profiles** stored in localStorage; data partitioned by `profile_name` in Supabase.
- **Auth**: SHA-256 password stored in localStorage (no backend auth).
- **Export**: CSV export via `ExportCsv` component.

## Goals tab

Added in `GoalsDashboard.tsx`. Five sections:
- **Studio Buffer** — liquid vs dynamic buffer target (monthly burn × 13) and red line (× 3)
- **Owner Draw Monitor** — quarterly sum of `Owner Draw` category vs IDR 5M cap
- **Salary & Raise** — checks 13-month buffer for max 25% raise, 3-month net-positive streak
- **Freedom Number** — passive income (categories: Passive Income, Asset Royalties, Shorts Revenue, Game Sales) vs Lean/Comfort/PewDiePie Lite tiers
- **Quarterly Distribution** — 50/50 surplus split when buffer is met

All financial targets are derived live from `fixed_transactions` data.

## API for AI agents

**Supabase Edge Function** (pre-computed, no hallucination risk):
```
https://qidrhgwrynorskmyzmbm.supabase.co/functions/v1/finance-api
```

| Param | Values |
|---|---|
| `type` | `snapshot` (default) or `full` |
| `profile` | Profile name (default: localStorage active, fallback `Business`) |
| `limit` | Max records for `type=full` (default 100, max 1000) |
| `offset` | Offset for `type=full` (default 0) |
| `date_from` / `date_to` | Date range for `type=full` (`YYYY-MM-DD`) |

Returns the same computed data as the Goals tab — no raw calculations needed.

**Client-side JSON endpoint** (browser-based agents only):
```
?format=json&type=snapshot&profile=Business
```
Renders JSON instead of the app UI. Requires JS execution.
