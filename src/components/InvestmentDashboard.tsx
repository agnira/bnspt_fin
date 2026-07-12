import { useState, useMemo } from 'react';
import type { Transaction, FixedTransaction, InvestmentAssetType } from '../types';
import {
  CURRENCY_RATES,
  INCOME_TIER_CONFIG,
  INVESTMENT_ASSET_LABELS,
  INVESTMENT_ASSET_COLORS,
} from '../types';
import { useInvestments } from '../hooks/useInvestments';
import { useMarketData } from '../hooks/useMarketData';
import { formatCurrency, formatCompactCurrency, formatPercentage } from '../utils/formatters';

const RETIREMENT_TARGET = 2_400_000_000;
const EXPECTED_RETURN_RATE = 0.09;
const MONTHLY_RATE = EXPECTED_RETURN_RATE / 12;
const BUFFER_MONTHS = 13;

interface Props {
  transactions: Transaction[];
  fixedTransactions: FixedTransaction[];
  netIDR: number;
  profileName: string;
}

function SectionCard({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-5 text-left hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors"
      >
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</h3>
        <svg className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && <div className="px-5 pb-5">{children}</div>}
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

function StatusBadge({ label, color }: { label: string; color: string }) {
  return <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${color}`}>{label}</span>;
}

function computeSignals(market: ReturnType<typeof useMarketData>['data']): { asset: InvestmentAssetType; signal: 'BUY' | 'HOLD' | 'CAUTION'; reason: string; recommended_action: string }[] {
  const signals: ReturnType<typeof computeSignals> = [];

  const idx30 = market.idx30;
  const peApprox = idx30.price > 0 ? (idx30.price / 500) : 16;
  if (peApprox < 15) {
    signals.push({ asset: 'idx30', signal: 'BUY', reason: `P/E estimated < 15 (${peApprox.toFixed(1)})`, recommended_action: 'Increase equity allocation by 10%' });
  } else if (peApprox > 20) {
    signals.push({ asset: 'idx30', signal: 'CAUTION', reason: `P/E estimated > 20 (${peApprox.toFixed(1)})`, recommended_action: 'Reduce new equity purchases, shift to buffer' });
  } else {
    signals.push({ asset: 'idx30', signal: 'HOLD', reason: `P/E neutral (${peApprox.toFixed(1)})`, recommended_action: 'Maintain baseline 15-20% allocation' });
  }

  if (market.usd_idr > 16500) {
    signals.push({ asset: 'usdt', signal: 'BUY', reason: `USD/IDR high at ${market.usd_idr.toLocaleString('id-ID')}`, recommended_action: 'Hedge with 5-10% USDT' });
  } else {
    signals.push({ asset: 'usdt', signal: 'HOLD', reason: `USD/IDR stable at ${market.usd_idr.toLocaleString('id-ID')}`, recommended_action: 'Keep 5% USDT hedge' });
  }

  if (market.inflation_rate > 5) {
    signals.push({ asset: 'emas', signal: 'BUY', reason: `Inflation high at ${market.inflation_rate}%`, recommended_action: 'Increase gold allocation by 5%' });
  } else {
    signals.push({ asset: 'emas', signal: 'HOLD', reason: `Inflation normal at ${market.inflation_rate}%`, recommended_action: 'Maintain 10-15% gold allocation' });
  }

  if (market.sbn_avg_yield > 7) {
    signals.push({ asset: 'sbn', signal: 'BUY', reason: `SBN yield attractive at ${market.sbn_avg_yield}%`, recommended_action: 'Lock in high-yield SBN, allocate 30-35%' });
  } else {
    signals.push({ asset: 'sbn', signal: 'HOLD', reason: `SBN yield at ${market.sbn_avg_yield}%`, recommended_action: 'Maintain 25-35% SBN allocation' });
  }

  signals.push({ asset: 'pasar_uang', signal: 'HOLD', reason: 'Money market stable', recommended_action: 'Maintain 30-40% as liquidity buffer' });

  return signals;
}

const signalColors: Record<string, string> = {
  BUY: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  HOLD: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  CAUTION: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
};

export default function InvestmentDashboard({ transactions, fixedTransactions, netIDR, profileName }: Props) {
  const {
    accounts,
    contributions,
    loading,
    addAccount,
    addContribution,
    deleteContribution,
    addValuation,
    calculateAllocation,
    getPortfolioSummary,
    getBufferProgress,
    checkAchievements,
  } = useInvestments(profileName);

  const { data: market, isStale, refresh } = useMarketData();

  const monthlyBurn = useMemo(
    () => fixedTransactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount * CURRENCY_RATES[t.currency], 0),
    [fixedTransactions],
  );

  const bufferTarget = monthlyBurn * BUFFER_MONTHS;
  const bufferProgress = getBufferProgress(monthlyBurn, netIDR);
  const portfolioSummary = getPortfolioSummary(monthlyBurn, bufferTarget);
  const achievements = checkAchievements();
  const signals = useMemo(() => computeSignals(market), [market]);

  const currentMonth = new Date().toISOString().slice(0, 7);

  const currentMonthIncome = useMemo(() => {
    return transactions
      .filter(t => t.type === 'income' && t.category !== 'Balance Move' && t.date.startsWith(currentMonth))
      .reduce((s, t) => s + t.amount * CURRENCY_RATES[t.currency], 0);
  }, [transactions, currentMonth]);

  const [incomeInput, setIncomeInput] = useState('');
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [showAddValuation, setShowAddValuation] = useState(false);
  const [showAddContribution, setShowAddContribution] = useState(false);
  const [newAccount, setNewAccount] = useState({ name: '', type: 'pasar_uang' as InvestmentAssetType, platform: '', target_allocation_pct: '' });
  const [newValuation, setNewValuation] = useState({ account_id: '', total_value: '', cost_basis: '' });
  const [newContribution, setNewContribution] = useState({ account_id: '', amount: '', notes: '' });

  const effectiveIncome = incomeInput ? parseFloat(incomeInput) || 0 : currentMonthIncome;
  const allocation = effectiveIncome > 0 ? calculateAllocation(effectiveIncome, monthlyBurn, bufferProgress.current, bufferProgress.target) : null;

  const avgMonthlyContribution = contributions.length > 0
    ? contributions.slice(0, 3).reduce((s, c) => s + c.amount_idr, 0) / Math.min(contributions.length, 3)
    : 0;

  let projectedRetirement: string | null = null;
  if (avgMonthlyContribution > 0 && portfolioSummary.total_value_idr < RETIREMENT_TARGET) {
    let portfolio = portfolioSummary.total_value_idr;
    let months = 0;
    while (portfolio < RETIREMENT_TARGET && months < 600) {
      portfolio = portfolio * (1 + MONTHLY_RATE) + avgMonthlyContribution;
      months++;
    }
    if (months < 600) {
      const d = new Date();
      d.setMonth(d.getMonth() + months);
      projectedRetirement = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    }
  } else if (portfolioSummary.total_value_idr >= RETIREMENT_TARGET) {
    projectedRetirement = 'Reached!';
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400 dark:text-slate-500 text-sm">
        Loading investments...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-xs bg-indigo-100 text-indigo-700 px-2.5 py-1 rounded-full font-medium">
          All values in IDR
        </span>
        {isStale && (
          <button onClick={refresh} className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline">
            Refresh market data
          </button>
        )}
      </div>

      {/* Buffer Progress */}
      <SectionCard title="Emergency Buffer">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">
              {formatCurrency(bufferProgress.current, 'IDR')}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {bufferProgress.months_covered.toFixed(1)} months of burn &middot; Target: {formatCurrency(bufferProgress.target, 'IDR')} ({BUFFER_MONTHS} bulan)
            </p>
          </div>
          <div className="text-right">
            {bufferProgress.percentage >= 100 ? (
              <StatusBadge label="Target Met" color="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" />
            ) : bufferProgress.percentage >= 50 ? (
              <StatusBadge label="Building" color="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" />
            ) : (
              <StatusBadge label="Critical" color="bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400" />
            )}
          </div>
        </div>
        <div className="mt-3">
          <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>{formatPercentage(bufferProgress.percentage)}</span>
            <span>{bufferProgress.estimated_complete ? `Est. ${bufferProgress.estimated_complete}` : '—'}</span>
          </div>
          <ProgressBar
            value={bufferProgress.current}
            max={bufferProgress.target}
            color={bufferProgress.percentage >= 100 ? 'bg-emerald-500' : bufferProgress.percentage >= 50 ? 'bg-amber-500' : 'bg-rose-500'}
          />
        </div>
      </SectionCard>

      {/* Income Allocation */}
      <SectionCard title="Income Allocation Calculator">
        <div className="mb-3">
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs text-slate-500 dark:text-slate-400">
              {currentMonth} Income
              {currentMonthIncome > 0 && (
                <span className="ml-2 text-emerald-600 dark:text-emerald-400 font-medium">
                  {formatCurrency(currentMonthIncome, 'IDR')} (auto)
                </span>
              )}
            </label>
            {incomeInput && (
              <button
                onClick={() => setIncomeInput('')}
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Reset to auto
              </button>
            )}
          </div>
          <input
            type="number"
            value={incomeInput}
            onChange={e => setIncomeInput(e.target.value)}
            placeholder={currentMonthIncome > 0 ? `Auto: ${currentMonthIncome.toLocaleString('id-ID')}` : 'Enter monthly income'}
            className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {allocation && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-lg">{INCOME_TIER_CONFIG[allocation.tier].emoji}</span>
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {INCOME_TIER_CONFIG[allocation.tier].label.toUpperCase()}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                &middot; Income {formatCurrency(allocation.fixed_expenses + allocation.excess_income, 'IDR')}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3 border border-blue-200 dark:border-blue-800">
                <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">Buffer ({INCOME_TIER_CONFIG[allocation.tier].buffer_pct}%)</p>
                <p className="text-lg font-bold text-blue-700 dark:text-blue-300">{formatCurrency(allocation.allocation.buffer, 'IDR')}</p>
              </div>
              <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-3 border border-emerald-200 dark:border-emerald-800">
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Invest ({INCOME_TIER_CONFIG[allocation.tier].invest_pct}%)</p>
                <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">{formatCurrency(allocation.allocation.investment, 'IDR')}</p>
              </div>
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-3 border border-purple-200 dark:border-purple-800">
                <p className="text-xs text-purple-600 dark:text-purple-400 font-medium">Reward ({INCOME_TIER_CONFIG[allocation.tier].reward_pct}%)</p>
                <p className="text-lg font-bold text-purple-700 dark:text-purple-300">{formatCurrency(allocation.allocation.reward, 'IDR')}</p>
              </div>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400">
              Buffer progress: {formatPercentage(allocation.buffer_progress.percentage)} &middot; {allocation.buffer_progress.months_covered.toFixed(1)} months covered
              {allocation.buffer_progress.months_remaining > 0 && ` &middot; ~${allocation.buffer_progress.months_remaining} months to target`}
            </div>

            {allocation.allocation.investment > 0 && (
              <button
                onClick={() => {
                  if (accounts.length > 0) {
                    setNewContribution(prev => ({ ...prev, amount: String(Math.round(allocation.allocation.investment)) }));
                    setShowAddContribution(true);
                  }
                }}
                className="w-full py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
              >
                Record as Contribution
              </button>
            )}
          </div>
        )}
      </SectionCard>

      {/* Portfolio Summary */}
      <SectionCard title="Portfolio Summary">
        {accounts.length === 0 ? (
          <div className="text-center py-6">
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">No investment accounts yet</p>
            <button
              onClick={() => setShowAddAccount(true)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
            >
              + Add Account
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">
                  {formatCompactCurrency(portfolioSummary.total_value_idr, 'IDR')}
                </p>
                <p className={`text-xs font-medium ${portfolioSummary.total_gain_loss >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {portfolioSummary.total_gain_loss >= 0 ? '+' : ''}{formatCurrency(portfolioSummary.total_gain_loss, 'IDR')} ({portfolioSummary.total_gain_loss >= 0 ? '+' : ''}{formatPercentage(portfolioSummary.total_gain_loss_pct)})
                </p>
              </div>
              <button
                onClick={() => setShowAddAccount(true)}
                className="px-3 py-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition-colors"
              >
                + Add Account
              </button>
            </div>

            <div className="space-y-2">
              {portfolioSummary.allocation.map(a => (
                <div key={a.type} className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${INVESTMENT_ASSET_COLORS[a.type]}`} />
                  <span className="text-sm text-slate-700 dark:text-slate-200 flex-1">{INVESTMENT_ASSET_LABELS[a.type]}</span>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{formatCompactCurrency(a.value, 'IDR')}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 w-12 text-right">{formatPercentage(a.pct)}</span>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 dark:border-slate-700 pt-3">
              <button
                onClick={() => setShowAddValuation(true)}
                className="w-full py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
              >
                + Update Valuation
              </button>
            </div>
          </div>
        )}
      </SectionCard>

      {/* Investment Signals */}
      <SectionCard title="Investment Signals">
        <div className="space-y-3">
          {signals.map(s => (
            <div key={s.asset} className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
              <StatusBadge label={s.signal} color={signalColors[s.signal]} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{INVESTMENT_ASSET_LABELS[s.asset]}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{s.reason}</p>
                <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-0.5">{s.recommended_action}</p>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Economic Indicators */}
      <SectionCard title="Economic Watch">
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
            <p className="text-xs text-slate-500 dark:text-slate-400">USD/IDR</p>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{market.usd_idr.toLocaleString('id-ID')}</p>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
            <p className="text-xs text-slate-500 dark:text-slate-400">USDT/IDR</p>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{market.usdt_idr.toLocaleString('id-ID')}</p>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
            <p className="text-xs text-slate-500 dark:text-slate-400">Gold (IDR/gram)</p>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{formatCompactCurrency(market.gold_idr_per_gram, 'IDR')}</p>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
            <p className="text-xs text-slate-500 dark:text-slate-400">SBN Yield</p>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{market.sbn_avg_yield}%</p>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
            <p className="text-xs text-slate-500 dark:text-slate-400">Inflation</p>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{market.inflation_rate}%</p>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
            <p className="text-xs text-slate-500 dark:text-slate-400">IDX30</p>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{market.idx30.price.toLocaleString('id-ID')}</p>
          </div>
        </div>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
          Values from APIs or defaults. Click section headers to override manually.
        </p>
      </SectionCard>

      {/* Retirement Progress */}
      <SectionCard title="Retirement Goal (Age 40)">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">
                {formatCompactCurrency(portfolioSummary.retirement_progress.current, 'IDR')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                of {formatCurrency(RETIREMENT_TARGET, 'IDR')} target
              </p>
            </div>
            <div className="text-right">
              <StatusBadge
                label={portfolioSummary.retirement_progress.percentage >= 100 ? 'Reached!' : `${formatPercentage(portfolioSummary.retirement_progress.percentage)}`}
                color={portfolioSummary.retirement_progress.percentage >= 100 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-slate-100 text-slate-500'}
              />
            </div>
          </div>
          <ProgressBar
            value={portfolioSummary.retirement_progress.current}
            max={RETIREMENT_TARGET}
            color="bg-indigo-500"
          />
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Monthly Avg Contribution</p>
              <p className="font-semibold text-slate-700 dark:text-slate-200">{formatCurrency(avgMonthlyContribution, 'IDR')}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Projected</p>
              <p className="font-semibold text-slate-700 dark:text-slate-200">{projectedRetirement || '—'}</p>
            </div>
          </div>
          {avgMonthlyContribution > 0 && projectedRetirement && projectedRetirement !== 'Reached!' && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Need more contributions to reach target by age 40.
            </p>
          )}
        </div>
      </SectionCard>

      {/* Achievements */}
      <SectionCard title="Investment Achievements">
        <div className="grid grid-cols-2 gap-3">
          {achievements.map(a => (
            <div
              key={a.key}
              className={`p-3 rounded-lg border ${
                a.unlocked
                  ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800'
                  : 'bg-slate-50 dark:bg-slate-700/50 border-slate-200 dark:border-slate-600 opacity-60'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-xl">{a.icon}</span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">{a.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{a.xp} XP</p>
                </div>
              </div>
              {a.progress !== null && (
                <div className="mt-2">
                  <ProgressBar value={a.progress} max={100} color="bg-indigo-500" />
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">{formatPercentage(a.progress)}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Contribution History */}
      {contributions.length > 0 && (
        <SectionCard title="Contribution History">
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {contributions.slice(0, 20).map(c => {
              const account = accounts.find(a => a.id === c.account_id);
              return (
                <div key={c.id} className="flex items-center justify-between text-sm p-2 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
                  <div>
                    <p className="font-medium text-slate-700 dark:text-slate-200">{account?.name || 'Unknown'}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{c.transaction_date}{c.notes ? ` — ${c.notes}` : ''}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-emerald-600">{formatCurrency(c.amount_idr, 'IDR')}</p>
                    <button
                      onClick={() => deleteContribution(c.id)}
                      className="text-xs text-rose-500 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>
      )}

      {/* Add Account Modal */}
      {showAddAccount && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Add Investment Account</h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Name</label>
                <input
                  type="text"
                  value={newAccount.name}
                  onChange={e => setNewAccount(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Bibit - IDX30"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Type</label>
                <select
                  value={newAccount.type}
                  onChange={e => setNewAccount(prev => ({ ...prev, type: e.target.value as InvestmentAssetType }))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {(Object.keys(INVESTMENT_ASSET_LABELS) as InvestmentAssetType[]).map(t => (
                    <option key={t} value={t}>{INVESTMENT_ASSET_LABELS[t]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Platform</label>
                <input
                  type="text"
                  value={newAccount.platform}
                  onChange={e => setNewAccount(prev => ({ ...prev, platform: e.target.value }))}
                  placeholder="e.g. Bibit, Ajaib, Binance"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Target Allocation %</label>
                <input
                  type="number"
                  value={newAccount.target_allocation_pct}
                  onChange={e => setNewAccount(prev => ({ ...prev, target_allocation_pct: e.target.value }))}
                  placeholder="e.g. 25"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowAddAccount(false)}
                className="flex-1 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!newAccount.name) return;
                  await addAccount({
                    name: newAccount.name,
                    type: newAccount.type,
                    platform: newAccount.platform || null,
                    currency: 'IDR',
                    target_allocation_pct: newAccount.target_allocation_pct ? parseFloat(newAccount.target_allocation_pct) : null,
                    is_buffer: false,
                    is_active: true,
                  });
                  setNewAccount({ name: '', type: 'pasar_uang', platform: '', target_allocation_pct: '' });
                  setShowAddAccount(false);
                }}
                className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Update Valuation Modal */}
      {showAddValuation && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Update Valuation</h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Account</label>
                <select
                  value={newValuation.account_id}
                  onChange={e => setNewValuation(prev => ({ ...prev, account_id: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select account</option>
                  {accounts.filter(a => a.is_active).map(a => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Current Value (IDR)</label>
                <input
                  type="number"
                  value={newValuation.total_value}
                  onChange={e => setNewValuation(prev => ({ ...prev, total_value: e.target.value }))}
                  placeholder="e.g. 8500000"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Cost Basis (IDR, optional)</label>
                <input
                  type="number"
                  value={newValuation.cost_basis}
                  onChange={e => setNewValuation(prev => ({ ...prev, cost_basis: e.target.value }))}
                  placeholder="e.g. 8000000"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowAddValuation(false)}
                className="flex-1 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!newValuation.account_id || !newValuation.total_value) return;
                  const val = parseFloat(newValuation.total_value);
                  await addValuation({
                    account_id: newValuation.account_id,
                    valuation_date: new Date().toISOString().slice(0, 10),
                    total_value: val,
                    cost_basis: newValuation.cost_basis ? parseFloat(newValuation.cost_basis) : null,
                    currency: 'IDR',
                    rate_idr: null,
                    value_idr: val,
                    source: 'manual',
                  });
                  setNewValuation({ account_id: '', total_value: '', cost_basis: '' });
                  setShowAddValuation(false);
                }}
                className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Contribution Modal */}
      {showAddContribution && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Record Contribution</h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Account</label>
                <select
                  value={newContribution.account_id}
                  onChange={e => setNewContribution(prev => ({ ...prev, account_id: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select account</option>
                  {accounts.filter(a => a.is_active).map(a => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Amount (IDR)</label>
                <input
                  type="number"
                  value={newContribution.amount}
                  onChange={e => setNewContribution(prev => ({ ...prev, amount: e.target.value }))}
                  placeholder="e.g. 800000"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Notes (optional)</label>
                <input
                  type="text"
                  value={newContribution.notes}
                  onChange={e => setNewContribution(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="e.g. Monthly DCA - IDX30"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowAddContribution(false)}
                className="flex-1 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!newContribution.account_id || !newContribution.amount) return;
                  const amount = parseFloat(newContribution.amount);
                  await addContribution({
                    account_id: newContribution.account_id,
                    transaction_date: new Date().toISOString().slice(0, 10),
                    amount,
                    currency: 'IDR',
                    rate_idr: null,
                    amount_idr: amount,
                    income_that_month: null,
                    tier_at_contribution: null,
                    notes: newContribution.notes || null,
                  });
                  setNewContribution({ account_id: '', amount: '', notes: '' });
                  setShowAddContribution(false);
                }}
                className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
              >
                Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
