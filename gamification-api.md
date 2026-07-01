# Gamification API — AI Agent Reference

## Supabase Edge Function

```
https://qidrhgwrynorskmyzmbm.supabase.co/functions/v1/gamification-api
```

| Param | Values |
|---|---|
| `action` | `state` (default), `history`, `evaluate`, `claim-reward` |
| `profile` | Profile name (default `Business`) |
| `month` | `YYYY-MM` for `history` and `evaluate` (default: current month) |
| `reward_id` | Reward UUID for `claim-reward` |

No API key required. All endpoints support `GET`. `evaluate` and `claim-reward` also accept `POST` (same params).

---

### Get current state

```
GET /functions/v1/gamification-api?action=state&profile=Business
```

Returns level, XP, streak, XP progress, and last month's result.

```json
{
  "level": 3,
  "title": "Cashflow Guardian",
  "badge_emoji": "⚔️",
  "total_xp": 2450,
  "xp_for_current_level": 1500,
  "xp_for_next_level": 3000,
  "progress_pct": 63.3,
  "xp_earned_this_month": 450,
  "current_streak": 4,
  "best_streak": 6,
  "month_result": "gold"
}
```

---

### Get month history

```
GET /functions/v1/gamification-api?action=history&month=2026-07&profile=Business
```

Returns XP entries and rewards for a specific month.

```json
{
  "month": "2026-07",
  "xp_entries": [
    { "date": "2026-07-01", "amount": 100, "reason": "monthly_target_bronze", "detail": "Income ≥ Monthly Burn" }
  ],
  "total_xp": 250,
  "rewards": [
    { "date": "2026-07-01", "reward_type": "jajan", "reward_label": "Jajan bebas Rp 50.000", "nominal": 50000, "status": "available" }
  ]
}
```

---

### Evaluate month

```
POST /functions/v1/gamification-api?action=evaluate&month=2026-07&profile=Business
```

Reads financial data, computes tier/XP/streak/rewards, writes to gamification tables.

**Tier thresholds (income vs monthly burn):**

| Tier | Multiple | Reward |
|---|---|---|
| 💎 Platinum | ≥ 5× | Jajan Rp 100.000 |
| 🥇 Gold | ≥ 3× | Jajan Rp 50.000 |
| 🥈 Silver | ≥ 1.5× | Jajan Rp 25.000 |
| 🥉 Bronze | ≥ 1× | XP only |

**XP breakdown:**

| Source | Amount |
|---|---|
| Bronze | 100 XP |
| Silver (cumulative) | +50 XP |
| Gold (cumulative) | +100 XP |
| Platinum (cumulative) | +100 XP |
| Overachievement (per Rp 1M above burn) | +10 XP (capped +200) |
| Streak bonus (≥ 3 months) | +50 XP |
| Level up | +100 XP |

**Response:**

```json
{
  "month": "2026-07",
  "income": 18000000,
  "monthly_burn": 6300000,
  "income_vs_burn": 2.86,
  "tier": "gold",
  "tier_label": "Gold",
  "tier_emoji": "🥇",
  "burn_covered": true,
  "xp_earned": 250,
  "streak_bonus": 50,
  "level_up_bonus": 0,
  "total_xp_added": 300,
  "new_level": 3,
  "new_title": "Cashflow Guardian",
  "new_streak": 4,
  "rewards": [
    { "reward_type": "jajan", "nominal": 50000, "label": "Jajan bebas Rp 50.000" }
  ],
  "xp_breakdown": [
    { "reason": "monthly_target_bronze", "amount": 100, "detail": "Income ≥ Monthly Burn" },
    { "reason": "monthly_target_silver", "amount": 50, "detail": "Income ≥ 1.5× Monthly Burn" },
    { "reason": "monthly_target_gold", "amount": 100, "detail": "Income ≥ 3× Monthly Burn" },
    { "reason": "overachievement_bonus", "amount": 110, "detail": "Rp 11.700.000 above burn = 11M × 10 XP" },
    { "reason": "streak_bonus", "amount": 50, "detail": "4-month streak!" }
  ]
}
```

---

### Claim reward

```
POST /functions/v1/gamification-api?action=claim-reward&reward_id=<uuid>&profile=Business
```

Marks a reward as claimed. Rewards expire 90 days after creation if unclaimed.

```json
{
  "status": "claimed",
  "reward_id": "550e8400-e29b-41d4-a716-446655440000",
  "claimed_at": "2026-07-01T12:00:00.000Z",
  "reward": { ... }
}
```

---

## Level system

10 levels defined in `src/data/level_definitions.json`:

| Level | Title | XP Required | Badge |
|---|---|---|---|
| 1 | Newbie | 0 | 🌱 |
| 2 | Budget Survivor | 500 | 🛡️ |
| 3 | Cashflow Guardian | 1,500 | ⚔️ |
| 4 | Finance Knight | 3,000 | 🗡️ |
| 5 | Treasury Baron | 6,000 | 🏰 |
| 6 | Money Sage | 10,000 | 🧙 |
| 7 | Bank of BANAS | 18,000 | 🏦 |
| 8 | Financial Wizard | 30,000 | 🔮 |
| 9 | Wealth Dragon | 50,000 | 🐉 |
| 10 | Freedom King 👑 | 80,000 | 👑 |

---

## Reward types

| Type | Description |
|---|---|
| `jajan` | Guilt-free spending money (IDR) |
| `off_day` | One day off / no-work pass |
| `steam_game` | Budget for Steam game purchase |
| `title_flair` | Special cosmetic badge on dashboard |

Rewards have three states: `available` → `claimed` (within 90 days) → `expired`.

---

## Database tables

| Table | Purpose |
|---|---|
| `gamification_state` | Single row per profile — level, XP, streak, last eval |
| `xp_log` | Append-only log of XP transactions |
| `reward_log` | Rewards earned with claim status |

All tables have `profile_name` column — always filter by it.
