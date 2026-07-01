import { useState, useEffect, useCallback } from 'react';
import type {
  GamificationState, XpLogEntry, RewardLogEntry, LevelDefinition,
  Tier, XpReason, EvaluationResult, XpHistoryPoint, RewardType, Currency,
} from '../types';
import { supabase } from '../lib/supabase';
import levelDefinitions from '../data/level_definitions.json';

const LEVELS = levelDefinitions as LevelDefinition[];
const OVERACHIEVEMENT_XP_PER_MILLION = 10;
const OVERACHIEVEMENT_XP_CAP = 200;
const STREAK_BONUS_XP = 50;
const LEVEL_UP_XP = 100;

interface UseGamificationReturn {
  state: GamificationState | null;
  xpHistory: XpHistoryPoint[];
  rewards: RewardLogEntry[];
  loading: boolean;
  evaluating: boolean;
  error: string | null;
  evaluate: (month: string, income: number, monthlyBurn: number) => Promise<EvaluationResult>;
  claimReward: (rewardId: string) => Promise<void>;
}

function computeLevel(totalXp: number): { level: number; title: string; xpForCurrent: number; xpForNext: number } {
  let current = LEVELS[0];
  let next = LEVELS[1];
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (totalXp >= LEVELS[i].xp_required) {
      current = LEVELS[i];
      next = LEVELS[i + 1] || LEVELS[i];
      break;
    }
  }
  return {
    level: current.level,
    title: current.title,
    xpForCurrent: current.xp_required,
    xpForNext: next.xp_required,
  };
}

function computeTier(income: number, monthlyBurn: number): { tier: Tier; label: string; emoji: string } {
  if (monthlyBurn <= 0) return income > 0 ? { tier: 'bronze', label: 'Bronze', emoji: '🥉' } : { tier: null, label: 'Missed', emoji: '❌' };
  const ratio = income / monthlyBurn;
  if (ratio >= 5) return { tier: 'platinum', label: 'Platinum', emoji: '💎' };
  if (ratio >= 3) return { tier: 'gold', label: 'Gold', emoji: '🥇' };
  if (ratio >= 1.5) return { tier: 'silver', label: 'Silver', emoji: '🥈' };
  if (ratio >= 1) return { tier: 'bronze', label: 'Bronze', emoji: '🥉' };
  return { tier: null, label: 'Missed', emoji: '❌' };
}

function computeXpForTier(tier: Tier): { xp: number; breakdown: { reason: XpReason; amount: number; detail: string }[] } {
  const breakdown: { reason: XpReason; amount: number; detail: string }[] = [];
  let total = 0;

  if (tier === 'bronze' || tier === 'silver' || tier === 'gold' || tier === 'platinum') {
    breakdown.push({ reason: 'monthly_target_bronze', amount: 100, detail: 'Income ≥ Monthly Burn' });
    total += 100;
  }
  if (tier === 'silver' || tier === 'gold' || tier === 'platinum') {
    breakdown.push({ reason: 'monthly_target_silver', amount: 50, detail: 'Income ≥ 1.5× Monthly Burn' });
    total += 50;
  }
  if (tier === 'gold' || tier === 'platinum') {
    breakdown.push({ reason: 'monthly_target_gold', amount: 100, detail: 'Income ≥ 3× Monthly Burn' });
    total += 100;
  }
  if (tier === 'platinum') {
    breakdown.push({ reason: 'monthly_target_platinum', amount: 100, detail: 'Income ≥ 5× Monthly Burn' });
    total += 100;
  }

  return { xp: total, breakdown };
}

function computeOverachievementBonus(income: number, monthlyBurn: number): { xp: number; detail: string } {
  if (monthlyBurn <= 0 || income <= monthlyBurn) return { xp: 0, detail: '' };
  const excess = income - monthlyBurn;
  const millions = Math.floor(excess / 1_000_000);
  const xp = Math.min(millions * OVERACHIEVEMENT_XP_PER_MILLION, OVERACHIEVEMENT_XP_CAP);
  return { xp, detail: `Rp ${excess.toLocaleString('id-ID')} above burn = ${millions}M × ${OVERACHIEVEMENT_XP_PER_MILLION} XP` };
}

function getRewardForTier(tier: Tier): { reward_type: RewardType; nominal: number; label: string }[] {
  if (tier === 'platinum') return [{ reward_type: 'jajan', nominal: 100000, label: 'Jajan bebas Rp 100.000' }];
  if (tier === 'gold') return [{ reward_type: 'jajan', nominal: 50000, label: 'Jajan bebas Rp 50.000' }];
  if (tier === 'silver') return [{ reward_type: 'jajan', nominal: 25000, label: 'Jajan bebas Rp 25.000' }];
  return [];
}

export function useGamification(profileName: string): UseGamificationReturn {
  const [state, setState] = useState<GamificationState | null>(null);
  const [xpHistory, setXpHistory] = useState<XpHistoryPoint[]>([]);
  const [rewards, setRewards] = useState<RewardLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadState() {
    const { data, error } = await supabase
      .from('gamification_state')
      .select('*')
      .eq('profile_name', profileName)
      .maybeSingle();

    if (error) throw error;

    if (data) {
      setState(data as GamificationState);
    } else {
      const { data: inserted, error: insertError } = await supabase
        .from('gamification_state')
        .insert({ profile_name: profileName })
        .select()
        .single();
      if (insertError) throw insertError;
      setState(inserted as GamificationState);
    }
  }

  async function loadXpHistory() {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    const startMonth = sixMonthsAgo.toISOString().slice(0, 7);

    const { data, error } = await supabase
      .from('xp_log')
      .select('*')
      .eq('profile_name', profileName)
      .gte('month', startMonth)
      .order('month', { ascending: true });

    if (error) throw error;

    const agg = new Map<string, number>();
    for (const entry of (data || []) as XpLogEntry[]) {
      agg.set(entry.month, (agg.get(entry.month) || 0) + entry.amount);
    }

    const months: XpHistoryPoint[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const m = d.toISOString().slice(0, 7);
      months.push({ month: m, xp: agg.get(m) || 0 });
    }
    setXpHistory(months);
  }

  async function loadRewards() {
    const { data, error } = await supabase
      .from('reward_log')
      .select('*')
      .eq('profile_name', profileName)
      .eq('status', 'available')
      .order('date', { ascending: false });

    if (error) throw error;
    setRewards((data || []) as RewardLogEntry[]);
  }

  async function loadAll() {
    await Promise.all([loadState(), loadXpHistory(), loadRewards()]);
  }

  useEffect(() => {
    loadAll()
      .catch(err => setError(String(err)))
      .finally(() => setLoading(false));
  }, [profileName]);

  const evaluate = useCallback(async (month: string, income: number, monthlyBurn: number): Promise<EvaluationResult> => {
    setEvaluating(true);
    setError(null);

    try {
      const { tier, label: tierLabel, emoji: tierEmoji } = computeTier(income, monthlyBurn);
      const burnCovered = tier !== null;
      const incomeVsBurn = monthlyBurn > 0 ? Math.round((income / monthlyBurn) * 100) / 100 : 0;

      const { xp: tierXp, breakdown } = computeXpForTier(tier);
      const overachievement = computeOverachievementBonus(income, monthlyBurn);
      if (overachievement.xp > 0) {
        breakdown.push({ reason: 'overachievement_bonus', amount: overachievement.xp, detail: overachievement.detail });
      }

      let currentStreak = state?.current_streak || 0;
      let bestStreak = state?.best_streak || 0;

      if (burnCovered) {
        currentStreak += 1;
        if (currentStreak > bestStreak) bestStreak = currentStreak;
      } else {
        currentStreak = 0;
      }

      let streakBonusXp = 0;
      if (burnCovered && currentStreak >= 3) {
        streakBonusXp = STREAK_BONUS_XP;
        breakdown.push({ reason: 'streak_bonus', amount: streakBonusXp, detail: `${currentStreak}-month streak!` });
      }

      const oldTotalXp = state?.total_xp || 0;
      const xpFromTierAndBonus = tierXp + overachievement.xp + streakBonusXp;
      const oldLevel = computeLevel(oldTotalXp);
      const newTotalXp = oldTotalXp + xpFromTierAndBonus;
      const newLevel = computeLevel(newTotalXp);
      const leveledUp = newLevel.level > oldLevel.level;

      let levelUpXp = 0;
      if (leveledUp) {
        levelUpXp = LEVEL_UP_XP;
        breakdown.push({ reason: 'level_up_bonus', amount: LEVEL_UP_XP, detail: `Level up! ${oldLevel.title} → ${newLevel.title}` });
      }

      const totalXpAdded = xpFromTierAndBonus + levelUpXp;
      const finalTotalXp = oldTotalXp + totalXpAdded;
      const finalLevel = computeLevel(finalTotalXp);

      const rewardsToIssue = getRewardForTier(tier);
      const today = new Date().toISOString().slice(0, 10);
      const xpEntries = breakdown.map(b => ({
        date: today,
        month,
        amount: b.amount,
        reason: b.reason,
        detail: b.detail,
        profile_name: profileName,
      }));

      const rewardEntries = rewardsToIssue.map(r => ({
        date: today,
        month,
        tier: tier!,
        reward_type: r.reward_type,
        reward_label: r.label,
        nominal: r.nominal,
        currency: 'IDR' as Currency,
        status: 'available' as const,
        claimed_at: null,
        profile_name: profileName,
      }));

      await supabase.from('xp_log').insert(xpEntries);

      if (rewardEntries.length > 0) {
        await supabase.from('reward_log').insert(rewardEntries);
      }

      const { error: updateError } = await supabase
        .from('gamification_state')
        .update({
          level: finalLevel.level,
          title: finalLevel.title,
          total_xp: finalTotalXp,
          current_streak: currentStreak,
          best_streak: bestStreak,
          last_month_result: tier,
          last_evaluated_month: month,
          updated_at: new Date().toISOString(),
        })
        .eq('profile_name', profileName);

      if (updateError) throw updateError;

      await loadAll();

      const result: EvaluationResult = {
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
        total_xp_added: totalXpAdded,
        new_level: finalLevel.level,
        new_title: finalLevel.title,
        new_streak: currentStreak,
        rewards: rewardsToIssue,
        xp_breakdown: breakdown,
      };

      return result;
    } catch (err) {
      const msg = String(err);
      setError(msg);
      throw err;
    } finally {
      setEvaluating(false);
    }
  }, [profileName, state]);

  const claimReward = useCallback(async (rewardId: string) => {
    const now = new Date().toISOString();
    const { error } = await supabase
      .from('reward_log')
      .update({ status: 'claimed', claimed_at: now })
      .eq('id', rewardId)
      .eq('profile_name', profileName);

    if (error) throw error;
    setRewards(prev => prev.filter(r => r.id !== rewardId));
  }, [profileName]);

  return { state, xpHistory, rewards, loading, evaluating, error, evaluate, claimReward };
}
