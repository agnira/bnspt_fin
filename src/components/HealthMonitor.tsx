import type { Currency } from '../types';
import type { Transaction } from '../types';
import { formatCurrency } from '../utils/formatters';

interface Props {
  transactions: Transaction[];
  currency: Currency;
}

function HealthCard({ label, value, color, icon }: { label: string; value: string; color: string; icon: string }) {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-4 flex items-center gap-3">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg ${color}`}>
        {icon}
      </div>
      <div>
        <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
        <p className="text-base font-bold text-slate-800 dark:text-slate-100">{value}</p>
      </div>
    </div>
  );
}

export default function HealthMonitor({ transactions, currency }: Props) {
  const filtered = transactions.filter(t => t.currency === currency);
  const totalIncome = filtered.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const net = totalIncome - totalExpense;
  const expenseRatio = totalIncome > 0 ? (totalExpense / totalIncome) * 100 : 0;

  const getStatus = () => {
    if (net <= 0) return { label: 'Critical', color: 'text-rose-600', bg: 'bg-rose-50', border: 'border-rose-200' };
    if (expenseRatio > 80) return { label: 'Warning', color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200' };
    if (expenseRatio > 50) return { label: 'Fair', color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200' };
    return { label: 'Healthy', color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200' };
  };

  const status = getStatus();

  return (
    <div className="space-y-4">
      <div className={`rounded-xl border p-5 ${status.bg} ${status.border}`}>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">Studio Health</p>
        <p className={`text-2xl font-bold ${status.color}`}>{status.label}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {net <= 0
            ? 'Expenses exceed income — review costs urgently.'
            : expenseRatio > 80
              ? 'High expense ratio — consider reducing costs.'
              : expenseRatio > 50
                ? 'Moderate expense ratio — stable but room to improve.'
                : 'Low expense ratio — great financial discipline!'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <HealthCard
          label="Total Income"
          value={formatCurrency(totalIncome, currency)}
          color="bg-emerald-100 text-emerald-600"
          icon="↑"
        />
        <HealthCard
          label="Total Expenses"
          value={formatCurrency(totalExpense, currency)}
          color="bg-rose-100 text-rose-600"
          icon="↓"
        />
        <HealthCard
          label="Net Profit"
          value={formatCurrency(net, currency)}
          color={net >= 0 ? 'bg-blue-100 text-blue-600' : 'bg-rose-100 text-rose-600'}
          icon={net >= 0 ? '+' : '−'}
        />
        <HealthCard
          label="Expense Ratio"
          value={`${expenseRatio.toFixed(1)}%`}
          color="bg-purple-100 text-purple-600"
          icon="%"
        />
      </div>

      {totalIncome > 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">Expense-to-Income Ratio</p>
          <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-3 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                expenseRatio > 80 ? 'bg-rose-500' : expenseRatio > 50 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.min(expenseRatio, 100)}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-slate-400 dark:text-slate-500 mt-1">
            <span>0%</span>
            <span>50%</span>
            <span>100%</span>
          </div>
        </div>
      )}
    </div>
  );
}
