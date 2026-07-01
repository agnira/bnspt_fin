import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import type { Transaction, FixedTransaction, Currency } from '../types';
import { CURRENCY_RATES } from '../types';
import { formatCurrency } from '../utils/formatters';

interface CombinedSummary {
  totalIncomeIDR: number;
  totalExpenseIDR: number;
  netIDR: number;
  perCurrency: {
    currency: Currency;
    income: number;
    expense: number;
    net: number;
    incomeIDR: number;
    expenseIDR: number;
    netIDR: number;
  }[];
}

interface MonthlyData {
  month: string;
  income: number;
  expense: number;
}

interface Props {
  summary: CombinedSummary;
  monthlyData: MonthlyData[];
  transactions: Transaction[];
  fixedTransactions: FixedTransaction[];
}

const CURRENCY_LABELS: Record<Currency, string> = { IDR: 'Indonesian Rupiah', USD: 'US Dollar', USDT: 'Tether' };
const COLORS = ['#6366f1', '#f59e0b', '#ef4444', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#84cc16'];

function currentMonthLabel(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function healthFromRatio(ratio: number): { label: string; color: string; bg: string; border: string } {
  if (ratio > 100) return { label: 'Critical', color: 'text-rose-600', bg: 'bg-rose-50', border: 'border-rose-200' };
  if (ratio > 80) return { label: 'Warning', color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200' };
  if (ratio > 50) return { label: 'Fair', color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200' };
  return { label: 'Healthy', color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200' };
}

function StatCard({ label, value, color, bg, size }: { label: string; value: string; color: string; bg: string; size?: 'sm' | 'lg' }) {
  return (
    <div className={`rounded-xl border ${bg} p-4 ${size === 'lg' ? 'lg:col-span-2' : ''}`}>
      <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">{label}</p>
      <p className={`${size === 'lg' ? 'text-3xl' : 'text-xl'} font-bold ${color}`}>{value}</p>
    </div>
  );
}

function HealthCard({ title, ratio, health }: { title: string; ratio: number; health: { label: string; color: string; bg: string; border: string } }) {
  return (
    <div className={`rounded-xl border p-5 ${health.bg} ${health.border}`}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">{title}</p>
        <p className={`text-lg font-bold ${health.color}`}>{health.label}</p>
      </div>
      <div className="w-full bg-slate-200/60 dark:bg-slate-600/60 rounded-full h-2.5 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${health.label === 'Healthy' ? 'bg-emerald-500' : health.label === 'Fair' ? 'bg-blue-500' : health.label === 'Warning' ? 'bg-amber-500' : 'bg-rose-500'}`}
          style={{ width: `${Math.min(ratio, 100)}%` }}
        />
      </div>
      <p className="text-xs text-slate-500 mt-1.5">Expense ratio: {ratio.toFixed(1)}%</p>
    </div>
  );
}

export default function Dashboard({ summary, monthlyData, transactions, fixedTransactions }: Props) {
  const { totalIncomeIDR, totalExpenseIDR, netIDR, perCurrency } = summary;

  const cm = currentMonthLabel();
  const cmData = monthlyData.find(d => d.month === cm);
  const cmIncome = cmData?.income ?? 0;
  const cmExpense = cmData?.expense ?? 0;
  const cmNet = cmIncome - cmExpense;
  const cmRatio = cmIncome > 0 ? (cmExpense / cmIncome) * 100 : 100;
  const cmHealth = healthFromRatio(cmRatio);

  const monthsWithData = monthlyData.filter(d => d.income > 0);
  const avgRatio = monthsWithData.length > 0
    ? monthsWithData.reduce((s, d) => s + (d.expense / d.income) * 100, 0) / monthsWithData.length
    : 100;
  const avgHealth = healthFromRatio(avgRatio);

  const [unpaidOpen, setUnpaidOpen] = useState(false);

  const unpaidExpenses = fixedTransactions.filter(ft => {
    if (ft.type !== 'expense') return false;
    return !transactions.some(t => t.fixed_id === ft.id && t.date.startsWith(cm));
  });
  const unpaidTotal = unpaidExpenses.reduce((s, ft) => s + ft.amount * CURRENCY_RATES[ft.currency], 0);

  const expenseByCategory = transactions
    .filter(t => t.type === 'expense')
    .reduce<Record<string, number>>((acc, t) => {
      acc[t.category] = (acc[t.category] || 0) + t.amount * CURRENCY_RATES[t.currency];
      return acc;
    }, {});

  const pieData = Object.entries(expenseByCategory)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs bg-indigo-100 text-indigo-700 px-2.5 py-1 rounded-full font-medium">
          All currencies converted to IDR
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Current Balance"
          value={formatCurrency(netIDR, 'IDR')}
          color={netIDR >= 0 ? 'text-emerald-600' : 'text-rose-600'}
          bg={netIDR >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}
          size="lg"
        />
        <StatCard
          label="This Month Income"
          value={formatCurrency(cmIncome, 'IDR')}
          color="text-emerald-600"
          bg="bg-emerald-50 border-emerald-200"
        />
        <StatCard
          label="This Month Expenses"
          value={formatCurrency(cmExpense, 'IDR')}
          color="text-rose-600"
          bg="bg-rose-50 border-rose-200"
        />
        <StatCard
          label="This Month Deviation"
          value={formatCurrency(cmNet, 'IDR')}
          color={cmNet >= 0 ? 'text-blue-600' : 'text-rose-600'}
          bg={cmNet >= 0 ? 'bg-blue-50 border-blue-200' : 'bg-rose-50 border-rose-200'}
        />
      </div>

      {/* Unpaid Fixed Items */}
      {fixedTransactions.length > 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
          <button onClick={() => setUnpaidOpen(o => !o)} className="w-full flex items-center justify-between mb-3 text-left">
            <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Unpaid Fixed Items — {cm}
            </h3>
            <div className="flex items-center gap-2">
              {unpaidExpenses.length > 0 ? (
                <span className="text-xs font-medium text-amber-600 bg-amber-50 dark:bg-amber-900/30 dark:text-amber-400 px-2 py-0.5 rounded-full">
                  {unpaidExpenses.length} items &middot; {formatCurrency(unpaidTotal, 'IDR')}
                </span>
              ) : (
                <span className="text-xs font-medium text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 dark:text-emerald-400 px-2 py-0.5 rounded-full">
                  All covered ✓
                </span>
              )}
              <svg className={`w-4 h-4 text-slate-400 transition-transform ${unpaidOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </button>
          {unpaidOpen && (
            unpaidExpenses.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500">All monthly obligations are covered.</p>
            ) : (
              <div className="space-y-1.5">
                {unpaidExpenses.map(ft => (
                  <div key={ft.id} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-rose-500">●</span>
                      <span className="text-slate-700 dark:text-slate-200 truncate">{ft.description || ft.category}</span>
                      <span className="text-xs text-slate-400 dark:text-slate-500 shrink-0">{ft.category}</span>
                    </div>
                    <span className="font-medium text-rose-600 dark:text-rose-400 shrink-0 ml-2">
                      {formatCurrency(ft.amount, ft.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {monthsWithData.length > 0 ? (
          <HealthCard title="Current Month Health" ratio={cmRatio} health={cmHealth} />
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/50 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">Current Month Health</p>
            <p className="text-slate-400 dark:text-slate-500 text-sm">No data this month</p>
          </div>
        )}
        {monthsWithData.length > 0 ? (
          <HealthCard title="Average Health" ratio={avgRatio} health={avgHealth} />
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/50 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">Average Health</p>
            <p className="text-slate-400 dark:text-slate-500 text-sm">No data yet</p>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">Per-Currency Breakdown (in IDR)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700">
                <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-300">Currency</th>
                <th className="text-right py-2 px-4 font-medium text-emerald-600">Income</th>
                <th className="text-right py-2 px-4 font-medium text-rose-600">Expenses</th>
                <th className="text-right py-2 pl-4 font-medium text-slate-600">Net</th>
              </tr>
            </thead>
            <tbody>
              {perCurrency.map(pc => (
                <tr key={pc.currency} className="border-b border-slate-100 dark:border-slate-700">
                  <td className="py-2 pr-4 text-slate-700 dark:text-slate-200 font-medium">{pc.currency} <span className="text-slate-400 dark:text-slate-500 font-normal">{CURRENCY_LABELS[pc.currency]}</span></td>
                  <td className="py-2 px-4 text-right text-emerald-600">{formatCurrency(pc.incomeIDR, 'IDR')}</td>
                  <td className="py-2 px-4 text-right text-rose-600">{formatCurrency(pc.expenseIDR, 'IDR')}</td>
                  <td className={`py-2 pl-4 text-right font-medium ${pc.netIDR >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {pc.netIDR >= 0 ? '+' : ''}{formatCurrency(pc.netIDR, 'IDR')}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="py-3 pr-4 text-slate-800 dark:text-slate-100">Total</td>
                <td className="py-3 px-4 text-right text-emerald-600">{formatCurrency(totalIncomeIDR, 'IDR')}</td>
                <td className="py-3 px-4 text-right text-rose-600">{formatCurrency(totalExpenseIDR, 'IDR')}</td>
                <td className={`py-3 pl-4 text-right ${netIDR >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {netIDR >= 0 ? '+' : ''}{formatCurrency(netIDR, 'IDR')}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">Monthly Income vs Expenses (IDR)</h3>
        {monthlyData.length > 0 ? (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={monthlyData}>
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="income" fill="#10b981" name="Income" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expense" fill="#ef4444" name="Expense" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-sm text-slate-400 dark:text-slate-500 text-center py-8">No data yet</p>
        )}
      </div>

      {pieData.filter(d => d.value > 0).length > 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">Expense Distribution (IDR)</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={pieData.filter(d => d.value > 0)}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={100}
                label={({ name, percent }: { name?: string; percent?: number }) => `${name ?? ''} ${((percent ?? 0) * 100).toFixed(0)}%`}
              >
                {pieData.filter(d => d.value > 0).map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
