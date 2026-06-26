import type { Transaction, FixedTransaction } from '../types';
import { CURRENCY_RATES } from '../types';
import { formatCurrency } from '../utils/formatters';

const OWNER_DRAW_QUARTERLY_CAP = 5_000_000;
const BUFFER_MULTIPLIER = 13;
const RED_LINE_MULTIPLIER = 3;
const RAISE_MAX_PCT = 0.25;

const PASSIVE_CATEGORIES = ['Passive Income', 'Asset Royalties', 'Shorts Revenue', 'Game Sales'];

const FREEDOM_TIERS = [
  { label: 'PewDiePie Lite', min: 100_000_000, color: 'text-purple-600' },
  { label: 'Comfort', min: 40_000_000, color: 'text-blue-600' },
  { label: 'Lean', min: 15_000_000, color: 'text-emerald-600' },
] as const;

interface MonthlyData {
  month: string;
  income: number;
  expense: number;
}

interface Props {
  transactions: Transaction[];
  fixedTransactions: FixedTransaction[];
  monthlyData: MonthlyData[];
  netIDR: number;
}

function getCurrentQuarter(): { start: string; end: string; label: string } {
  const now = new Date();
  const year = now.getFullYear();
  const q = Math.floor(now.getMonth() / 3) + 1;
  const startMonth = (q - 1) * 3 + 1;
  const endMonth = q * 3;
  return {
    start: `${year}-${String(startMonth).padStart(2, '0')}-01`,
    end: `${year}-${String(endMonth).padStart(2, '0')}-31`,
    label: `Q${q} ${year}`,
  };
}

function getNextQuarterlyReview(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const reviewMonths = [0, 3, 6, 9];
  const next = reviewMonths.find(m => m > month) ?? reviewMonths[0];
  const reviewYear = next > month ? year : year + 1;
  return new Date(reviewYear, next, 1).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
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

function StatusBadge({ label, color }: { label: string; color: string }) {
  return <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${color}`}>{label}</span>;
}

export default function GoalsDashboard({ transactions, fixedTransactions, monthlyData, netIDR }: Props) {
  const quarter = getCurrentQuarter();
  const liquid = netIDR;

  // --- Dynamic calculations from fixed transactions ---
  const monthlyBurn = fixedTransactions
    .filter(t => t.type === 'expense')
    .reduce((s, t) => s + t.amount * CURRENCY_RATES[t.currency], 0);

  const monthlySalary = fixedTransactions
    .filter(t => t.type === 'expense' && t.category === 'Salary')
    .reduce((s, t) => s + t.amount * CURRENCY_RATES[t.currency], 0);

  const bufferTarget = monthlyBurn * BUFFER_MULTIPLIER;
  const redLine = monthlyBurn * RED_LINE_MULTIPLIER;
  const monthsOfBurn = monthlyBurn > 0 ? (liquid / monthlyBurn).toFixed(1) : '0';

  const bufferReady = liquid >= bufferTarget;
  const surplus = liquid - bufferTarget;
  const personalBonus = surplus > 0 ? surplus * 0.5 : 0;
  const studioReinvest = surplus > 0 ? surplus * 0.5 : 0;
  const redLineActive = liquid < redLine;

  // --- Owner draws ---
  const ownerDraws = transactions.filter(t =>
    t.type === 'expense' && t.category === 'Owner Draw' && t.date >= quarter.start && t.date <= quarter.end
  );
  const totalOwnerDraws = ownerDraws.reduce((s, t) => s + t.amount, 0);

  // --- Salary & Raise ---
  const sortedMonths = [...monthlyData].sort((a, b) => b.month.localeCompare(a.month));
  const last3Months = sortedMonths.slice(0, 3);
  const threeMonthsPositive = last3Months.length === 3 && last3Months.every(m => (m.income - m.expense) >= 0);

  const maxRaiseSalary = monthlySalary * (1 + RAISE_MAX_PCT);
  const raiseBufferTarget = maxRaiseSalary * BUFFER_MULTIPLIER;
  const raiseBufferReady = liquid >= raiseBufferTarget;

  // --- Passive income ---
  const currentMonth = new Date().toISOString().slice(0, 7);
  const passiveIncome = transactions.filter(t =>
    t.type === 'income' && PASSIVE_CATEGORIES.includes(t.category) && t.date.startsWith(currentMonth)
  ).reduce((s, t) => s + t.amount * CURRENCY_RATES[t.currency], 0);

  const passiveMonthly = monthlyData.map(m => {
    const passive = transactions.filter(t =>
      t.type === 'income' && PASSIVE_CATEGORIES.includes(t.category) && t.date.startsWith(m.month)
    ).reduce((s, t) => s + t.amount * CURRENCY_RATES[t.currency], 0);
    return { ...m, passive };
  });

  const recentPassiveMonths = passiveMonthly.filter(m => m.passive > 0).sort((a, b) => b.month.localeCompare(a.month));

  const currentTier = FREEDOM_TIERS.find(t => passiveIncome >= t.min);

  const chartMax = Math.max(...passiveMonthly.filter(m => m.passive > 0).map(m => m.passive), 1);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-xs bg-indigo-100 text-indigo-700 px-2.5 py-1 rounded-full font-medium">
          All values in IDR
        </span>
      </div>

      {/* Section 1: Studio Buffer */}
      <SectionCard title="Studio Buffer">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">
              {formatCurrency(liquid, 'IDR')}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {monthsOfBurn} months of burn &middot; Red line at {formatCurrency(redLine, 'IDR')}
            </p>
          </div>
          <div className="text-right">
            {redLineActive ? (
              <StatusBadge label="CRITICAL" color="bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400" />
            ) : bufferReady ? (
              <StatusBadge label="Buffer Met" color="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" />
            ) : (
              <StatusBadge label="Building Buffer" color="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" />
            )}
          </div>
        </div>
        <div>
          <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>Target: {formatCurrency(bufferTarget, 'IDR')}</span>
            <span>{Math.min(Math.round((liquid / bufferTarget) * 100), 100)}%</span>
          </div>
          <ProgressBar
            value={liquid}
            max={bufferTarget}
            color={redLineActive ? 'bg-rose-500' : bufferReady ? 'bg-emerald-500' : 'bg-amber-500'}
          />
        </div>
        {redLineActive && (
          <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
            Red line active — freeze all owner draws, cut non-essentials.
          </p>
        )}
      </SectionCard>

      {/* Section 2: Owner Draw Monitor */}
      <SectionCard title={`Owner Draw Monitor — ${quarter.label}`}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">
              {formatCurrency(totalOwnerDraws, 'IDR')}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              of {formatCurrency(OWNER_DRAW_QUARTERLY_CAP, 'IDR')} quarterly cap
            </p>
          </div>
          {totalOwnerDraws > OWNER_DRAW_QUARTERLY_CAP && (
            <StatusBadge label="CAP BREACHED" color="bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400" />
          )}
        </div>
        <ProgressBar
          value={totalOwnerDraws}
          max={OWNER_DRAW_QUARTERLY_CAP}
          color={totalOwnerDraws > OWNER_DRAW_QUARTERLY_CAP ? 'bg-rose-500' : 'bg-indigo-500'}
        />
        {ownerDraws.length > 0 && (
          <div className="mt-2">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Draws this quarter:</p>
            <div className="max-h-32 overflow-y-auto space-y-1">
              {ownerDraws.map(t => (
                <div key={t.id} className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>{t.date} — {t.description || t.category}</span>
                  <span className="font-medium text-rose-600">{formatCurrency(t.amount, t.currency)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {totalOwnerDraws > OWNER_DRAW_QUARTERLY_CAP && (
          <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
            Cap breached — schedule immediate budget review.
          </p>
        )}
      </SectionCard>

      {/* Section 3: Salary & Raise Readiness */}
      <SectionCard title="Salary & Raise Readiness">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Current Salary</p>
            <p className="text-xl font-bold text-slate-800 dark:text-slate-100">
              {formatCurrency(monthlySalary, 'IDR')}/mo
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Next Review</p>
            <p className="text-xl font-bold text-slate-800 dark:text-slate-100 text-sm">
              {getNextQuarterlyReview()}
            </p>
          </div>
        </div>
        <div className="border-t border-slate-100 dark:border-slate-700 pt-3 space-y-2">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Max raise to {formatCurrency(maxRaiseSalary, 'IDR')}/mo (+25%) conditions:</p>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">13-month buffer ({formatCurrency(raiseBufferTarget, 'IDR')})</span>
              {raiseBufferReady ? (
                <StatusBadge label="Met" color="bg-emerald-100 text-emerald-700" />
              ) : (
                <StatusBadge label={`Need ${formatCurrency(raiseBufferTarget - liquid, 'IDR')} more`} color="bg-amber-100 text-amber-700" />
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">3 consecutive months net-positive</span>
              {threeMonthsPositive ? (
                <StatusBadge label="Pass" color="bg-emerald-100 text-emerald-700" />
              ) : (
                <StatusBadge label={last3Months.length < 3 ? 'Not enough data' : 'Failing'} color="bg-amber-100 text-amber-700" />
              )}
            </div>
          </div>
          {raiseBufferReady && threeMonthsPositive ? (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              Eligible for raise at next quarterly review.
            </p>
          ) : (
            <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
              Conditions not yet met for a raise.
            </p>
          )}
        </div>
      </SectionCard>

      {/* Section 4: Freedom Number */}
      <SectionCard title="Freedom Number — Monthly Passive Income">
        <div className="flex items-center justify-between mb-2">
          <div>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">
              {formatCurrency(passiveIncome, 'IDR')}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{currentMonth}</p>
          </div>
          <div className="text-right">
            {currentTier ? (
              <StatusBadge label={currentTier.label} color={`${currentTier.color} bg-opacity-20`} />
            ) : (
              <StatusBadge label="Below Lean" color="bg-slate-100 text-slate-500" />
            )}
          </div>
        </div>
        <div className="space-y-1.5 mb-3">
          {FREEDOM_TIERS.map(tier => (
            <div key={tier.label} className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">{tier.label}</span>
              <span className="font-medium text-slate-700 dark:text-slate-200">{formatCurrency(tier.min, 'IDR')}/mo</span>
            </div>
          ))}
        </div>
        {recentPassiveMonths.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-700 pt-3">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">Passive Income Trend</p>
            <div className="flex items-end gap-1 h-20">
              {[...passiveMonthly].sort((a, b) => a.month.localeCompare(b.month)).slice(-6).map(m => {
                const height = chartMax > 0 ? (m.passive / chartMax) * 100 : 0;
                const tierHit = FREEDOM_TIERS.find(t => m.passive >= t.min);
                return (
                  <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500">{m.month.slice(5)}</span>
                    <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-t relative" style={{ height: '100%', maxHeight: '60px' }}>
                      <div
                        className={`absolute bottom-0 w-full rounded-t transition-all ${tierHit ? 'bg-indigo-500' : 'bg-slate-300 dark:bg-slate-600'}`}
                        style={{ height: `${height}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </SectionCard>

      {/* Section 5: Quarterly Distribution */}
      <SectionCard title="Quarterly Profit Distribution">
        <div className="flex items-center justify-between mb-2">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Status</p>
            {bufferReady ? (
              <p className="text-lg font-semibold text-emerald-600">Buffer Met — Ready for Distribution</p>
            ) : (
              <p className="text-lg font-semibold text-amber-600">Building Buffer ({formatCurrency(bufferTarget - liquid, 'IDR')} to go)</p>
            )}
          </div>
        </div>
        <ProgressBar
          value={liquid}
          max={bufferTarget}
          color={bufferReady ? 'bg-emerald-500' : 'bg-amber-500'}
        />
        {surplus > 0 && (
          <div className="grid grid-cols-2 gap-4 mt-3">
            <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-3 border border-emerald-200 dark:border-emerald-800">
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Personal Bonus (50%)</p>
              <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">{formatCurrency(personalBonus, 'IDR')}</p>
            </div>
            <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-lg p-3 border border-indigo-200 dark:border-indigo-800">
              <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">Studio Reinvest (50%)</p>
              <p className="text-lg font-bold text-indigo-700 dark:text-indigo-300">{formatCurrency(studioReinvest, 'IDR')}</p>
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
