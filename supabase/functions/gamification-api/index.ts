import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const CURRENCY_RATES: Record<string, number> = { IDR: 1, USD: 16500, USDT: 16500 };

const LEVELS = [
  { level: 1,  title: "Newbie",           xp_required: 0,     badge_emoji: "🌱" },
  { level: 2,  title: "Budget Survivor",   xp_required: 500,  badge_emoji: "🛡️" },
  { level: 3,  title: "Cashflow Guardian", xp_required: 1500, badge_emoji: "⚔️" },
  { level: 4,  title: "Finance Knight",    xp_required: 3000, badge_emoji: "🗡️" },
  { level: 5,  title: "Treasury Baron",    xp_required: 6000, badge_emoji: "🏰" },
  { level: 6,  title: "Money Sage",        xp_required: 10000,badge_emoji: "🧙" },
  { level: 7,  title: "Bank of BANAS",     xp_required: 18000,badge_emoji: "🏦" },
  { level: 8,  title: "Financial Wizard",  xp_required: 30000,badge_emoji: "🔮" },
  { level: 9,  title: "Wealth Dragon",     xp_required: 50000,badge_emoji: "🐉" },
  { level: 10, title: "Freedom King 👑",    xp_required: 80000,badge_emoji: "👑" },
];

const OVERACHIEVEMENT_XP_PER_MILLION = 10;
const OVERACHIEVEMENT_XP_CAP = 200;
const STREAK_BONUS_XP = 50;
const LEVEL_UP_XP = 100;

function toIDR(amount: number, currency: string): number {
  return amount * (CURRENCY_RATES[currency] ?? 1);
}

function computeLevel(totalXp: number) {
  let current = LEVELS[0];
  let next = LEVELS[1];
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (totalXp >= LEVELS[i].xp_required) {
      current = LEVELS[i];
      next = LEVELS[i + 1] || LEVELS[i];
      break;
    }
  }
  return { level: current.level, title: current.title, xpForCurrent: current.xp_required, xpForNext: next.xp_required, currentBadge: current.badge_emoji, nextBadge: next.badge_emoji };
}

function computeTier(income: number, monthlyBurn: number) {
  if (monthlyBurn <= 0) return income > 0 ? { tier: "bronze", label: "Bronze", emoji: "🥉" } : { tier: null, label: "Missed", emoji: "❌" };
  const ratio = income / monthlyBurn;
  if (ratio >= 5) return { tier: "platinum", label: "Platinum", emoji: "💎" };
  if (ratio >= 3) return { tier: "gold", label: "Gold", emoji: "🥇" };
  if (ratio >= 1.5) return { tier: "silver", label: "Silver", emoji: "🥈" };
  if (ratio >= 1) return { tier: "bronze", label: "Bronze", emoji: "🥉" };
  return { tier: null, label: "Missed", emoji: "❌" };
}

function computeXpForTier(tier: string | null) {
  const breakdown: { reason: string; amount: number; detail: string }[] = [];
  let total = 0;

  if (tier && ["bronze", "silver", "gold", "platinum"].includes(tier)) {
    breakdown.push({ reason: "monthly_target_bronze", amount: 100, detail: "Income ≥ Monthly Burn" });
    total += 100;
  }
  if (tier && ["silver", "gold", "platinum"].includes(tier)) {
    breakdown.push({ reason: "monthly_target_silver", amount: 50, detail: "Income ≥ 1.5× Monthly Burn" });
    total += 50;
  }
  if (tier && ["gold", "platinum"].includes(tier)) {
    breakdown.push({ reason: "monthly_target_gold", amount: 100, detail: "Income ≥ 3× Monthly Burn" });
    total += 100;
  }
  if (tier === "platinum") {
    breakdown.push({ reason: "monthly_target_platinum", amount: 100, detail: "Income ≥ 5× Monthly Burn" });
    total += 100;
  }

  return { xp: total, breakdown };
}

function computeOverachievementBonus(income: number, monthlyBurn: number): { xp: number; detail: string } {
  if (monthlyBurn <= 0 || income <= monthlyBurn) return { xp: 0, detail: "" };
  const excess = income - monthlyBurn;
  const millions = Math.floor(excess / 1_000_000);
  const xp = Math.min(millions * OVERACHIEVEMENT_XP_PER_MILLION, OVERACHIEVEMENT_XP_CAP);
  return { xp, detail: `Rp ${excess.toLocaleString("id-ID")} above burn = ${millions}M × ${OVERACHIEVEMENT_XP_PER_MILLION} XP` };
}

function getRewardForTier(tier: string | null) {
  if (tier === "platinum") return [{ reward_type: "jajan", nominal: 100000, label: "Jajan bebas Rp 100.000" }];
  if (tier === "gold") return [{ reward_type: "jajan", nominal: 50000, label: "Jajan bebas Rp 50.000" }];
  if (tier === "silver") return [{ reward_type: "jajan", nominal: 25000, label: "Jajan bebas Rp 25.000" }];
  return [];
}

export default {
  fetch: withSupabase({ auth: ["none"] }, async (req, ctx) => {
    const db = ctx.supabase;

    const headers = {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "apikey, Authorization, Content-Type",
    };

    if (req.method === "OPTIONS") {
      return new Response(null, { headers, status: 204 });
    }

    if (req.method !== "GET" && req.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { headers, status: 405 });
    }

    try {
      const url = new URL(req.url);
      const action = url.searchParams.get("action") || "state";
      const profile = url.searchParams.get("profile") || "Business";

      switch (action) {
        case "state":
          return await handleState(db, profile, headers);
        case "history":
          return await handleHistory(db, profile, url, headers);
        case "evaluate":
          return await handleEvaluate(db, profile, url, req, headers);
        case "claim-reward":
          return await handleClaimReward(db, profile, url, req, headers);
        default:
          return Response.json({ error: `Unknown action: ${action}` }, { headers, status: 400 });
      }
    } catch (err) {
      return Response.json({ error: String(err) }, { headers, status: 500 });
    }
  }),
};

// deno-lint-ignore no-explicit-any
async function handleState(db: any, profile: string, headers: Record<string, string>) {
  const { data: stateData, error } = await db
    .from("gamification_state")
    .select("*")
    .eq("profile_name", profile)
    .maybeSingle();

  if (error) throw new Error(error.message);

  if (!stateData) {
    return Response.json({
      level: 1,
      title: "Newbie",
      badge_emoji: "🌱",
      total_xp: 0,
      xp_for_current_level: 0,
      xp_for_next_level: 500,
      progress_pct: 0,
      xp_earned_this_month: 0,
      current_streak: 0,
      best_streak: 0,
      month_result: null,
    }, { headers });
  }

  const levelInfo = computeLevel(stateData.total_xp);
  const progressPct = levelInfo.xpForNext > levelInfo.xpForCurrent
    ? ((stateData.total_xp - levelInfo.xpForCurrent) / (levelInfo.xpForNext - levelInfo.xpForCurrent)) * 100
    : 100;

  const currentMonth = new Date().toISOString().slice(0, 7);
  const { data: xpData } = await db
    .from("xp_log")
    .select("amount")
    .eq("profile_name", profile)
    .eq("month", currentMonth);

  const xpThisMonth = (xpData || []).reduce((s: number, r: { amount: number }) => s + r.amount, 0);

  return Response.json({
    level: stateData.level,
    title: stateData.title,
    badge_emoji: levelInfo.currentBadge,
    total_xp: stateData.total_xp,
    xp_for_current_level: levelInfo.xpForCurrent,
    xp_for_next_level: levelInfo.xpForNext,
    progress_pct: Math.round(progressPct * 10) / 10,
    xp_earned_this_month: xpThisMonth,
    current_streak: stateData.current_streak,
    best_streak: stateData.best_streak,
    month_result: stateData.last_month_result,
  }, { headers });
}

// deno-lint-ignore no-explicit-any
async function handleHistory(db: any, profile: string, url: URL, headers: Record<string, string>) {
  const month = url.searchParams.get("month");
  if (!month) {
    return Response.json({ error: "month query param required" }, { headers, status: 400 });
  }

  const [xpRes, rewardRes] = await Promise.all([
    db.from("xp_log").select("*").eq("profile_name", profile).eq("month", month).order("date", { ascending: true }),
    db.from("reward_log").select("*").eq("profile_name", profile).eq("month", month).order("date", { ascending: true }),
  ]);

  if (xpRes.error) throw new Error(xpRes.error.message);
  if (rewardRes.error) throw new Error(rewardRes.error.message);

  const xpEntries = xpRes.data || [];
  const totalXp = xpEntries.reduce((s: number, e: { amount: number }) => s + e.amount, 0);

  return Response.json({
    month,
    xp_entries: xpEntries,
    total_xp: totalXp,
    rewards: rewardRes.data || [],
  }, { headers });
}

// deno-lint-ignore no-explicit-any
async function handleEvaluate(db: any, profile: string, url: URL, req: Request, headers: Record<string, string>) {
  const month = url.searchParams.get("month") || new Date().toISOString().slice(0, 7);

  // Fetch financial data (same logic as finance-api snapshot)
  const [txRes, fixedRes, stateRes] = await Promise.all([
    db.from("transactions").select("*").eq("profile_name", profile),
    db.from("fixed_transactions").select("*").eq("profile_name", profile),
    db.from("gamification_state").select("*").eq("profile_name", profile).maybeSingle(),
  ]);

  if (txRes.error) throw new Error(txRes.error.message);
  if (fixedRes.error) throw new Error(fixedRes.error.message);
  if (stateRes.error) throw new Error(stateRes.error.message);

  const transactions = txRes.data || [];
  const fixedTransactions = fixedRes.data || [];
  const stateData = stateRes.data;

  // Compute monthly burn and income
  const monthlyBurn = fixedTransactions
    .filter((t: any) => t.type === "expense")
    .reduce((s: number, t: any) => s + toIDR(t.amount, t.currency), 0);

  const cmTxs = transactions.filter((t: any) => t.date.startsWith(month) && t.category !== "Balance Move");
  const income = cmTxs.filter((t: any) => t.type === "income").reduce((s: number, t: any) => s + toIDR(t.amount, t.currency), 0);

  // --- Evaluation logic (mirrors client hook) ---
  const { tier, label: tierLabel, emoji: tierEmoji } = computeTier(income, monthlyBurn);
  const burnCovered = tier !== null;
  const incomeVsBurn = monthlyBurn > 0 ? Math.round((income / monthlyBurn) * 100) / 100 : 0;

  const { xp: tierXp, breakdown } = computeXpForTier(tier);
  const overachievement = computeOverachievementBonus(income, monthlyBurn);
  if (overachievement.xp > 0) {
    breakdown.push({ reason: "overachievement_bonus", amount: overachievement.xp, detail: overachievement.detail });
  }

  let currentStreak = stateData?.current_streak || 0;
  let bestStreak = stateData?.best_streak || 0;

  if (burnCovered) {
    currentStreak += 1;
    if (currentStreak > bestStreak) bestStreak = currentStreak;
  } else {
    currentStreak = 0;
  }

  let streakBonusXp = 0;
  if (burnCovered && currentStreak >= 3) {
    streakBonusXp = STREAK_BONUS_XP;
    breakdown.push({ reason: "streak_bonus", amount: streakBonusXp, detail: `${currentStreak}-month streak!` });
  }

  const oldTotalXp = stateData?.total_xp || 0;
  const xpFromTierAndBonus = tierXp + overachievement.xp + streakBonusXp;
  const oldLevel = computeLevel(oldTotalXp);
  const newTotalXp = oldTotalXp + xpFromTierAndBonus;
  const newLevel = computeLevel(newTotalXp);
  const leveledUp = newLevel.level > oldLevel.level;

  let levelUpXp = 0;
  if (leveledUp) {
    levelUpXp = LEVEL_UP_XP;
    breakdown.push({ reason: "level_up_bonus", amount: LEVEL_UP_XP, detail: `Level up! ${oldLevel.title} → ${newLevel.title}` });
  }

  const totalXpAdded = xpFromTierAndBonus + levelUpXp;
  const finalTotalXp = oldTotalXp + totalXpAdded;
  const finalLevel = computeLevel(finalTotalXp);

  const rewardsToIssue = getRewardForTier(tier);
  const today = new Date().toISOString().slice(0, 10);

  // Write to DB
  const xpEntries = breakdown.map((b: { reason: string; amount: number; detail: string }) => ({
    date: today,
    month,
    amount: b.amount,
    reason: b.reason,
    detail: b.detail,
    profile_name: profile,
  }));

  const rewardEntries = rewardsToIssue.map((r: { reward_type: string; nominal: number; label: string }) => ({
    date: today,
    month,
    tier,
    reward_type: r.reward_type,
    reward_label: r.label,
    nominal: r.nominal,
    currency: "IDR",
    status: "available",
    profile_name: profile,
  }));

  if (xpEntries.length > 0) {
    const { error: xpErr } = await db.from("xp_log").insert(xpEntries);
    if (xpErr) throw new Error(xpErr.message);
  }

  if (rewardEntries.length > 0) {
    const { error: rewardErr } = await db.from("reward_log").insert(rewardEntries);
    if (rewardErr) throw new Error(rewardErr.message);
  }

  const { error: updateErr } = await db
    .from("gamification_state")
    .upsert({
      id: "main",
      level: finalLevel.level,
      title: finalLevel.title,
      total_xp: finalTotalXp,
      current_streak: currentStreak,
      best_streak: bestStreak,
      last_month_result: tier,
      last_evaluated_month: month,
      profile_name: profile,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });

  if (updateErr) throw new Error(updateErr.message);

  return Response.json({
    month,
    income,
    monthly_burn: monthlyBurn,
    income_vs_burn: incomeVsBurn,
    tier,
    tier_label: tierLabel,
    tier_emoji: tierEmoji,
    burn_covered: burnCovered,
    xp_earned: xpFromTierAndBonus,
    streak_bonus: streakBonusXp,
    level_up_bonus: levelUpXp,
    total_xp_added: totalXpAdded,
    new_level: finalLevel.level,
    new_title: finalLevel.title,
    new_streak: currentStreak,
    rewards: rewardsToIssue,
    xp_breakdown: breakdown,
  }, { headers });
}

// deno-lint-ignore no-explicit-any
async function handleClaimReward(db: any, profile: string, url: URL, req: Request, headers: Record<string, string>) {
  const rewardId = url.searchParams.get("reward_id");
  if (!rewardId) {
    return Response.json({ error: "reward_id query param required" }, { headers, status: 400 });
  }

  const now = new Date().toISOString();
  const { data, error } = await db
    .from("reward_log")
    .update({ status: "claimed", claimed_at: now })
    .eq("id", rewardId)
    .eq("profile_name", profile)
    .eq("status", "available")
    .select()
    .single();

  if (error) throw new Error(error.message);

  return Response.json({
    status: "claimed",
    reward_id: rewardId,
    claimed_at: now,
    reward: data,
  }, { headers });
}
