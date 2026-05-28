import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import type { Currency } from '../types';
import { CURRENCY_SYMBOLS, EXPENSE_CATEGORIES } from '../types';
import type { Transaction } from '../types';

interface MonthlyData {
  month: string;
  income: number;
  expense: number;
}

interface Props {
  monthlyData: MonthlyData[];
  transactions: Transaction[];
  currency: Currency;
}

const COLORS = ['#6366f1', '#f59e0b', '#ef4444', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#84cc16'];

export default function FinanceChart({ monthlyData, transactions, currency }: Props) {
  const symbol = CURRENCY_SYMBOLS[currency];

  const expenseByCategory = transactions
    .filter(t => t.type === 'expense' && t.currency === currency)
    .reduce<Record<string, number>>((acc, t) => {
      acc[t.category] = (acc[t.category] || 0) + t.amount;
      return acc;
    }, {});

  const pieData = Object.entries(expenseByCategory)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const allCategories = EXPENSE_CATEGORIES.filter(c => !expenseByCategory[c]);
  allCategories.forEach(c => {
    if (pieData.length < 6) {
      pieData.push({ name: c, value: 0 });
    }
  });

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">
          Monthly Income vs Expenses ({symbol})
        </h3>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={monthlyData}>
            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="income" fill="#10b981" name="Income" radius={[4, 4, 0, 0]} />
            <Bar dataKey="expense" fill="#ef4444" name="Expense" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {pieData.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">
            Expense Distribution ({symbol})
          </h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={pieData.filter(d => d.value > 0)}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={90}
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
