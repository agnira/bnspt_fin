import { useState, useEffect, useCallback } from 'react';
import type {
  InvestmentAccount,
  InvestmentContribution,
  PortfolioValuation,
  AllocationResult,
  PortfolioSummary,
  InvestmentAssetType,
  IncomeTier,
  InvestmentAchievement,
} from '../types';
import {
  CURRENCY_RATES,
  INCOME_TIER_CONFIG,
} from '../types';
import { supabase } from '../lib/supabase';

const DEFAULT_BUFFER_MONTHS = 13;
const RETIREMENT_TARGET = 2_400_000_000;
const EXPECTED_RETURN_RATE = 0.09;
const MONTHLY_RATE = EXPECTED_RETURN_RATE / 12;

function toIDR(amount: number, currency: string): number {
  if (currency === 'IDR') return amount;
  const rate = CURRENCY_RATES[currency as keyof typeof CURRENCY_RATES];
  return rate ? amount * rate : amount;
}

function determineTier(income: number, monthlyExpenses: number, bufferCurrent: number, bufferTarget: number): IncomeTier {
  if (bufferCurrent >= bufferTarget) return 'buffer_maxed';
  if (income <= monthlyExpenses) return 'survival';
  if (income < monthlyExpenses * 2) return 'stable';
  return 'growth';
}

export function useInvestments(profileName: string) {
  const [accounts, setAccounts] = useState<InvestmentAccount[]>([]);
  const [contributions, setContributions] = useState<InvestmentContribution[]>([]);
  const [valuations, setValuations] = useState<PortfolioValuation[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [accRes, contRes, valRes] = await Promise.all([
      supabase.from('investment_accounts').select('*').eq('profile_name', profileName).order('created_at', { ascending: true }),
      supabase.from('investment_contributions').select('*').eq('profile_name', profileName).order('transaction_date', { ascending: false }),
      supabase.from('portfolio_valuations').select('*').eq('profile_name', profileName).order('valuation_date', { ascending: false }),
    ]);
    if (!accRes.error && accRes.data) setAccounts(accRes.data as InvestmentAccount[]);
    if (!contRes.error && contRes.data) setContributions(contRes.data as InvestmentContribution[]);
    if (!valRes.error && valRes.data) setValuations(valRes.data as PortfolioValuation[]);
    setLoading(false);
  }, [profileName]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const addAccount = useCallback(async (a: Omit<InvestmentAccount, 'id' | 'created_at' | 'profile_name'>) => {
    const { data, error } = await supabase
      .from('investment_accounts')
      .insert({ ...a, profile_name: profileName })
      .select()
      .single();
    if (!error && data) setAccounts(prev => [...prev, data as InvestmentAccount]);
  }, [profileName]);

  const updateAccount = useCallback(async (id: string, a: Partial<InvestmentAccount>) => {
    const { data, error } = await supabase
      .from('investment_accounts')
      .update(a)
      .eq('id', id)
      .select()
      .single();
    if (!error && data) setAccounts(prev => prev.map(x => (x.id === id ? (data as InvestmentAccount) : x)));
  }, []);

  const deleteAccount = useCallback(async (id: string) => {
    const { error } = await supabase.from('investment_accounts').delete().eq('id', id);
    if (!error) setAccounts(prev => prev.filter(x => x.id !== id));
  }, []);

  const addContribution = useCallback(async (c: Omit<InvestmentContribution, 'id' | 'created_at' | 'profile_name'>) => {
    const { data, error } = await supabase
      .from('investment_contributions')
      .insert({ ...c, profile_name: profileName })
      .select()
      .single();
    if (!error && data) setContributions(prev => [data as InvestmentContribution, ...prev]);
  }, [profileName]);

  const deleteContribution = useCallback(async (id: string) => {
    const { error } = await supabase.from('investment_contributions').delete().eq('id', id);
    if (!error) setContributions(prev => prev.filter(x => x.id !== id));
  }, []);

  const addValuation = useCallback(async (v: Omit<PortfolioValuation, 'id' | 'created_at' | 'profile_name'>) => {
    const { data, error } = await supabase
      .from('portfolio_valuations')
      .insert({ ...v, profile_name: profileName })
      .select()
      .single();
    if (!error && data) setValuations(prev => [data as PortfolioValuation, ...prev]);
  }, [profileName]);

  const deleteValuation = useCallback(async (id: string) => {
    const { error } = await supabase.from('portfolio_valuations').delete().eq('id', id);
    if (!error) setValuations(prev => prev.filter(x => x.id !== id));
  }, []);

  const calculateAllocation = useCallback((income: number, monthlyBurn: number, bufferCurrent: number, bufferTarget: number): AllocationResult => {
    const tier = determineTier(income, monthlyBurn, bufferCurrent, bufferTarget);
    const config = INCOME_TIER_CONFIG[tier];
    const fixed_expenses = Math.min(income, monthlyBurn);
    const excess_income = Math.max(0, income - monthlyBurn);
    const buffer_alloc = excess_income * (config.buffer_pct / 100);
    const invest_alloc = excess_income * (config.invest_pct / 100);
    const reward_alloc = excess_income * (config.reward_pct / 100);
    const months_covered = monthlyBurn > 0 ? bufferCurrent / monthlyBurn : 0;
    const remaining = Math.max(0, bufferTarget - bufferCurrent);
    const months_remaining = invest_alloc > 0 ? Math.ceil(remaining / invest_alloc) : remaining > 0 ? Infinity : 0;
    const invest_pct = income > 0 ? (invest_alloc / income) * 100 : 0;

    return {
      tier,
      fixed_expenses,
      excess_income,
      allocation: { expenses: fixed_expenses, buffer: buffer_alloc, investment: invest_alloc, reward: reward_alloc },
      investment_percentage: invest_pct,
      buffer_progress: {
        current: bufferCurrent,
        target: bufferTarget,
        percentage: bufferTarget > 0 ? (bufferCurrent / bufferTarget) * 100 : 0,
        months_covered,
        months_remaining: months_remaining === Infinity ? -1 : months_remaining,
      },
    };
  }, []);

  const getPortfolioSummary = useCallback((monthlyBurn: number, bufferTarget: number): PortfolioSummary => {
    const latestValuations = new Map<string, PortfolioValuation>();
    for (const v of valuations) {
      if (!latestValuations.has(v.account_id)) {
        latestValuations.set(v.account_id, v);
      }
    }

    const typeTotals: Record<InvestmentAssetType, { value: number; cost: number }> = {
      pasar_uang: { value: 0, cost: 0 },
      sbn: { value: 0, cost: 0 },
      emas: { value: 0, cost: 0 },
      idx30: { value: 0, cost: 0 },
      usdt: { value: 0, cost: 0 },
    };

    for (const [accountId, val] of latestValuations) {
      const account = accounts.find(a => a.id === accountId);
      if (!account || !account.is_active) continue;
      const valIDR = toIDR(val.total_value, val.currency);
      const costIDR = val.cost_basis != null ? toIDR(val.cost_basis, val.currency) : valIDR;
      typeTotals[account.type].value += valIDR;
      typeTotals[account.type].cost += costIDR;
    }

    const totalValue = Object.values(typeTotals).reduce((s, t) => s + t.value, 0);
    const totalCost = Object.values(typeTotals).reduce((s, t) => s + t.cost, 0);
    const gainLoss = totalValue - totalCost;
    const gainLossPct = totalCost > 0 ? (gainLoss / totalCost) * 100 : 0;

    const allocation = (Object.entries(typeTotals) as [InvestmentAssetType, { value: number; cost: number }][])
      .filter(([, t]) => t.value > 0)
      .map(([type, t]) => ({ type, value: t.value, pct: totalValue > 0 ? (t.value / totalValue) * 100 : 0 }));

    const months_covered = monthlyBurn > 0 ? totalValue / monthlyBurn : 0;
    const buffer_pct = bufferTarget > 0 ? (totalValue / bufferTarget) * 100 : 0;

    const avgMonthlyContribution = contributions.length > 0
      ? contributions.slice(0, 3).reduce((s, c) => s + c.amount_idr, 0) / Math.min(contributions.length, 3)
      : 0;

    let projected_date: string | null = null;
    if (avgMonthlyContribution > 0 && totalValue < RETIREMENT_TARGET) {
      let portfolio = totalValue;
      let months = 0;
      const maxMonths = 600;
      while (portfolio < RETIREMENT_TARGET && months < maxMonths) {
        portfolio = portfolio * (1 + MONTHLY_RATE) + avgMonthlyContribution;
        months++;
      }
      if (months < maxMonths) {
        const d = new Date();
        d.setMonth(d.getMonth() + months);
        projected_date = d.toISOString().slice(0, 10);
      }
    } else if (totalValue >= RETIREMENT_TARGET) {
      projected_date = 'Reached!';
    }

    return {
      total_value_idr: totalValue,
      total_cost_basis: totalCost,
      total_gain_loss: gainLoss,
      total_gain_loss_pct: gainLossPct,
      allocation,
      retirement_progress: {
        current: totalValue,
        target: RETIREMENT_TARGET,
        percentage: totalValue > 0 ? (totalValue / RETIREMENT_TARGET) * 100 : 0,
        projected_date,
      },
      buffer_progress: {
        current: totalValue,
        target: bufferTarget,
        percentage: buffer_pct,
        months_covered,
      },
    };
  }, [accounts, valuations, contributions]);

  const getBufferProgress = useCallback((monthlyBurn: number, liquidNet: number): { current: number; target: number; percentage: number; months_covered: number; estimated_complete: string | null } => {
    const target = monthlyBurn * DEFAULT_BUFFER_MONTHS;
    const current = liquidNet;
    const percentage = target > 0 ? (current / target) * 100 : 0;
    const months_covered = monthlyBurn > 0 ? current / monthlyBurn : 0;

    let estimated_complete: string | null = null;
    if (current < target && contributions.length > 0) {
      const recent = contributions.slice(0, 6);
      const avgBuffer = recent.reduce((s, c) => s + c.amount_idr, 0) / recent.length;
      if (avgBuffer > 0) {
        const remaining = target - current;
        const months = Math.ceil(remaining / avgBuffer);
        const d = new Date();
        d.setMonth(d.getMonth() + months);
        estimated_complete = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      }
    } else if (current >= target) {
      estimated_complete = 'Reached!';
    }

    return { current, target, percentage, months_covered, estimated_complete };
  }, [contributions]);

  const checkAchievements = useCallback((): InvestmentAchievement[] => {
    const totalContributed = contributions.reduce((s, c) => s + c.amount_idr, 0);
    const uniqueMonths = [...new Set(contributions.map(c => c.transaction_date.slice(0, 7)))].sort();

    let consecutiveMonths = 0;
    if (uniqueMonths.length > 0) {
      const now = new Date();
      for (let i = uniqueMonths.length - 1; i >= 0; i--) {
        const [y, m] = uniqueMonths[i].split('-').map(Number);
        const expected = new Date(now.getFullYear(), now.getMonth() - (uniqueMonths.length - 1 - i), 1);
        const actual = new Date(y, m - 1, 1);
        if (actual.getFullYear() === expected.getFullYear() && actual.getMonth() === expected.getMonth()) {
          consecutiveMonths++;
        } else {
          break;
        }
      }
    }

    const achievements: InvestmentAchievement[] = [
      { key: 'first_investment', name: 'Investor Newbie', description: 'Make your first investment contribution', xp: 100, icon: '🌱', unlocked: contributions.length > 0, unlocked_at: contributions.length > 0 ? contributions[contributions.length - 1].transaction_date : null, progress: null },
      { key: 'consistent_3mo', name: 'Consistent Investor', description: 'Invest 3 months in a row', xp: 150, icon: '📅', unlocked: consecutiveMonths >= 3, unlocked_at: consecutiveMonths >= 3 ? uniqueMonths[uniqueMonths.length - 3] : null, progress: consecutiveMonths < 3 ? consecutiveMonths : null },
      { key: 'consistent_6mo', name: 'Steady Builder', description: 'Invest 6 months in a row', xp: 300, icon: '📆', unlocked: consecutiveMonths >= 6, unlocked_at: consecutiveMonths >= 6 ? uniqueMonths[uniqueMonths.length - 6] : null, progress: consecutiveMonths < 6 ? consecutiveMonths : null },
      { key: 'first_100m', name: 'Century Club', description: 'Portfolio hits Rp 100 jt', xp: 500, icon: '💎', unlocked: totalContributed >= 100_000_000, unlocked_at: null, progress: totalContributed < 100_000_000 ? (totalContributed / 100_000_000) * 100 : null },
      { key: 'windfall_master', name: 'Windfall Master', description: 'Invest 50%+ of windfall 3x', xp: 250, icon: '💰', unlocked: false, unlocked_at: null, progress: 0 },
    ];

    return achievements;
  }, [contributions]);

  return {
    accounts,
    contributions,
    valuations,
    loading,
    addAccount,
    updateAccount,
    deleteAccount,
    addContribution,
    deleteContribution,
    addValuation,
    deleteValuation,
    calculateAllocation,
    getPortfolioSummary,
    getBufferProgress,
    checkAchievements,
  };
}
