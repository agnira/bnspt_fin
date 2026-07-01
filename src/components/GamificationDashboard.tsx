import { useEffect, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import type { Transaction, FixedTransaction } from '../types';
import { CURRENCY_RATES } from '../types';
import { formatCurrency } from '../utils/formatters';
import { useGamification } from '../hooks/useGamification';
import levelDefinitions from '../data/level_definitions.json';

const TIER_THRESHOLDS = [
  { tier: 'bronze' as const, multiplier: 1, emoji: '🥉', label: 'Bronze' },
  { tier: 'silver' as const, multiplier: 1.5, emoji: '🥈', label: 'Silver' },
  { tier: 'gold' as const, multiplier: 3, emoji: '🥇', label: 'Gold' },
  { tier: 'platinum' as const, multiplier: 5, emoji: '💎', label: 'Platinum' },
];

interface Props {
  transactions: Transaction[];
  fixedTransactions: FixedTransaction[];
  profileName: string;
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
      <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</h3>
      {children}
    </div>
  );
}

function ProgressBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2.5 overflow-hidden">
      <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function GamificationDashboard({ transactions, fixedTransactions, profileName }: Props) {
  const { state, xpHistory, rewards, loading, evaluating, error, evaluate, claimReward } = useGamification(profileName);

  const currentMonth = new Date().toISOString().slice(0, 7);

  const monthlyBurn = useMemo(
    () => fixedTransactions
      .filter(t => t.type === 'expense')
      .reduce((s, t) => s + t.amount * CURRENCY_RATES[t.currency], 0),
    [fixedTransactions],
  );

  const { evalMonth, evalIncome } = useMemo(() => {
    const incomeByMonth = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== 'income' || t.category === 'Balance Move') continue;
      const m = t.date.slice(0, 7);
      incomeByMonth.set(m, (incomeByMonth.get(m) || 0) + t.amount * CURRENCY_RATES[t.currency]);
    }

    const cmIncome = incomeByMonth.get(currentMonth) || 0;

    if (cmIncome > 0) {
      return { evalMonth: currentMonth, evalIncome: cmIncome };
    }

    const sorted = [...incomeByMonth.entries()].sort(([a], [b]) => b.localeCompare(a));
    if (sorted.length > 0) {
      return { evalMonth: sorted[0][0], evalIncome: sorted[0][1] };
    }

    return { evalMonth: currentMonth, evalIncome: 0 };
  }, [transactions, currentMonth]);

  useEffect(() => {
    if (state && !evaluating && !loading) {
      const evaluatedMonth = state.last_evaluated_month;
      if (evaluatedMonth !== evalMonth) {
        evaluate(evalMonth, evalIncome, monthlyBurn).catch(() => {});
      }
    }
  }, [state, loading, evaluating, monthlyBurn, evalIncome, evalMonth, evaluate]);

  const levelInfo = useMemo(() => {
    if (!state) return null;
    const totalXp = state.total_xp;
    const levels = levelDefinitions;
    let current = levels[0];
    let next = levels[1];
    for (let i = levels.length - 1; i >= 0; i--) {
      if (totalXp >= levels[i].xp_required) {
        current = levels[i];
        next = levels[i + 1] || levels[i];
        break;
      }
    }
    const xpForCurrent = current.xp_required;
    const xpForNext = next.xp_required;
    const progressPct = xpForNext > xpForCurrent ? ((totalXp - xpForCurrent) / (xpForNext - xpForCurrent)) * 100 : 100;
    return { current, next, progressPct, xpForCurrent, xpForNext };
  }, [state]);

  const handleManualEval = () => {
    if (!evaluating) {
      evaluate(evalMonth, evalIncome, monthlyBurn).catch(() => {});
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400 dark:text-slate-500 text-sm">
        Loading gamification...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-xl p-3 text-xs text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* Hero Section */}
      {levelInfo && state && (
        <SectionCard title="🎮 Level Up Finance">
          <div className="flex items-center gap-4">
            <div className="text-4xl">{levelInfo.current.badge_emoji}</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <p className="text-lg font-bold text-slate-800 dark:text-slate-100">
                  {levelInfo.current.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Level {levelInfo.current.level}/10
                </p>
              </div>
              <ProgressBar
                value={state.total_xp - levelInfo.xpForCurrent}
                max={levelInfo.xpForNext - levelInfo.xpForCurrent}
                color="bg-indigo-500"
              />
              <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <span>{state.total_xp.toLocaleString()} XP</span>
                <span>{levelInfo.progressPct.toFixed(0)}%</span>
              </div>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                {levelInfo.xpForNext - state.total_xp > 0
                  ? `${(levelInfo.xpForNext - state.total_xp).toLocaleString()} XP to ${levelInfo.next.title}`
                  : 'Max level reached!'}
              </p>
            </div>
          </div>
          {state.current_streak > 0 && (
            <div className="flex items-center gap-1.5 text-sm mt-2">
              <span>🔥</span>
              <span className="font-semibold text-orange-600 dark:text-orange-400">
                {state.current_streak}-month streak!
              </span>
            </div>
          )}
        </SectionCard>
      )}

      {/* This Month + Rewards */}
      {state && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SectionCard title={state.last_evaluated_month === currentMonth ? 'This Month' : 'Last Evaluated'}>
            {state.last_evaluated_month && state.last_month_result != null ? (
              <div className="space-y-2">
                <div className="text-xs text-slate-400 dark:text-slate-500">
                  {state.last_evaluated_month}
                </div>
                <div className="text-3xl">
                  {state.last_month_result && TIER_THRESHOLDS.find(t => t.tier === state.last_month_result)?.emoji}
                  {!state.last_month_result && '❌'}
                </div>
                <p className="text-lg font-bold text-slate-800 dark:text-slate-100">
                  {state.last_month_result
                    ? TIER_THRESHOLDS.find(t => t.tier === state.last_month_result)?.label || state.last_month_result
                    : 'Missed'}
                </p>
                {monthlyBurn > 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {evalIncome > 0
                      ? `${(evalIncome / monthlyBurn).toFixed(1)}× burn covered`
                      : 'No income data'}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-slate-500 dark:text-slate-400 text-sm">Not yet evaluated</p>
                <button
                  onClick={handleManualEval}
                  disabled={evaluating}
                  className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {evaluating ? 'Evaluating...' : 'Evaluate Now'}
                </button>
              </div>
            )}
            {state.last_evaluated_month !== currentMonth && (
              <button
                onClick={handleManualEval}
                disabled={evaluating}
                className="mt-2 text-xs text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Evaluate current month →
              </button>
            )}
          </SectionCard>

          <SectionCard title="Stats">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">XP Earned</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {xpHistory.find(h => h.month === (state.last_evaluated_month || evalMonth))?.xp || 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Streak</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {state.current_streak} mo
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Best Streak</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {state.best_streak} mo
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Last Result</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {state.last_month_result
                    ? TIER_THRESHOLDS.find(t => t.tier === state.last_month_result)?.emoji
                    : '❌'} {state.last_month_result || 'Missed'}
                </span>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Rewards 🎁">
            {rewards.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500">No rewards available</p>
            ) : (
              <div className="space-y-2">
                {rewards.map(r => (
                  <div key={r.id} className="flex items-center justify-between bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-2.5 border border-emerald-200 dark:border-emerald-800">
                    <div>
                      <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">{r.reward_label}</p>
                      <p className="text-xs text-emerald-600 dark:text-emerald-400 capitalize">{r.reward_type}</p>
                    </div>
                    <button
                      onClick={() => claimReward(r.id)}
                      className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-700 transition-colors"
                    >
                      Claim
                    </button>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* Target Progress */}
      {monthlyBurn > 0 && (
        <SectionCard title={`Target Progress — ${evalMonth}`}>
          <div className="space-y-2.5">
            {TIER_THRESHOLDS.map(t => {
              const target = monthlyBurn * t.multiplier;
              const reached = evalIncome >= target;
              const pct = target > 0 ? Math.min((evalIncome / target) * 100, 100) : 0;
              return (
                <div key={t.tier} className="space-y-0.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-300">
                      {t.emoji} {t.label} ({t.multiplier}×)
                    </span>
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {formatCurrency(target, 'IDR')}
                    </span>
                  </div>
                  <ProgressBar
                    value={reached ? target : evalIncome}
                    max={target}
                    color={reached ? 'bg-emerald-500' : 'bg-indigo-500'}
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500">
                    <span>{reached ? '✅ Reached' : `${pct.toFixed(0)}%`}</span>
                    <span>{formatCurrency(evalIncome, 'IDR')}</span>
                  </div>
                </div>
              );
            })}
          </div>
          {monthlyBurn > 0 && evalIncome > 0 && (
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-700">
              <span>Income: {formatCurrency(evalIncome, 'IDR')}</span>
              <span>Burn: {formatCurrency(monthlyBurn, 'IDR')}</span>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {(evalIncome / monthlyBurn).toFixed(2)}× coverage
              </span>
            </div>
          )}
        </SectionCard>
      )}

      {/* XP History */}
      {xpHistory.length > 0 && (
        <SectionCard title="XP History (Last 6 Months)">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={xpHistory}>
              <XAxis dataKey="month" tick={{ fontSize: 11 }} tickFormatter={m => m.slice(5)} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(value) => [`${value} XP`, 'Earned']}
                labelFormatter={m => m}
              />
              <Bar dataKey="xp" fill="#6366f1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          {xpHistory.length > 0 && (
            <p className="text-xs text-slate-400 dark:text-slate-500">
              🏆 Best month: {xpHistory.reduce((best, curr) => curr.xp > best.xp ? curr : best, xpHistory[0]).month} ({xpHistory.reduce((best, curr) => curr.xp > best.xp ? curr : best, xpHistory[0]).xp} XP)
            </p>
          )}
        </SectionCard>
      )}

      {/* Level Roadmap */}
      {levelInfo && (
        <SectionCard title="Level Progression Roadmap">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {levelDefinitions.map(l => {
              const isCurrent = l.level === levelInfo.current.level;
              const isReached = l.level <= levelInfo.current.level;
              return (
                <div
                  key={l.level}
                  className={`flex flex-col items-center gap-0.5 min-w-[60px] p-2 rounded-lg transition-colors ${
                    isCurrent
                      ? 'bg-indigo-100 dark:bg-indigo-900/30 ring-2 ring-indigo-500'
                      : isReached
                        ? 'bg-slate-50 dark:bg-slate-700/50'
                        : 'opacity-40'
                  }`}
                >
                  <span className="text-xl">{l.badge_emoji}</span>
                  <span className={`text-[10px] font-medium text-center leading-tight ${
                    isCurrent
                      ? 'text-indigo-700 dark:text-indigo-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}>
                    {l.title}
                  </span>
                  <span className="text-[9px] text-slate-400 dark:text-slate-500">Lv.{l.level}</span>
                </div>
              );
            })}
          </div>
          {levelInfo.current.level < 10 && (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center mt-1">
              Current: {levelInfo.current.badge_emoji} Lv.{levelInfo.current.level} → Next: {levelInfo.next.badge_emoji} Lv.{levelInfo.next.level} ({(levelInfo.xpForNext - state!.total_xp).toLocaleString()} XP left)
            </p>
          )}
          {levelInfo.current.level >= 10 && (
            <p className="text-xs text-amber-600 dark:text-amber-400 text-center mt-1 font-medium">Max level reached — you are the Freedom King! 👑</p>
          )}
        </SectionCard>
      )}
    </div>
  );
}
