import type { Currency } from '../types';
import { formatCurrency } from '../utils/formatters';

interface MonthlyData {
  month: string;
  income: number;
  expense: number;
}

interface Props {
  data: MonthlyData[];
  currency: Currency;
}

export default function MonthlyReport({ data, currency }: Props) {
  if (data.length === 0) {
    return (
      <div className="text-sm text-slate-400 dark:text-slate-500 text-center py-4">
        No data for {currency}
      </div>
    );
  }

  const totalIncome = data.reduce((s, d) => s + d.income, 0);
  const totalExpense = data.reduce((s, d) => s + d.expense, 0);
  const totalNet = totalIncome - totalExpense;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-700">
            <th className="text-left py-2 pr-4 font-medium text-slate-600 dark:text-slate-300">Month</th>
            <th className="text-right py-2 px-4 font-medium text-emerald-600">Income</th>
            <th className="text-right py-2 px-4 font-medium text-rose-600">Expense</th>
            <th className="text-right py-2 pl-4 font-medium text-slate-600">Net</th>
          </tr>
        </thead>
        <tbody>
          {data.map(d => {
            const net = d.income - d.expense;
            return (
              <tr key={d.month} className="border-b border-slate-100 dark:border-slate-700">
                <td className="py-2 pr-4 text-slate-700 dark:text-slate-200">{d.month}</td>
                <td className="py-2 px-4 text-right text-emerald-600">{formatCurrency(d.income, currency)}</td>
                <td className="py-2 px-4 text-right text-rose-600">{formatCurrency(d.expense, currency)}</td>
                <td className={`py-2 pl-4 text-right font-medium ${net >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {net >= 0 ? '+' : ''}{formatCurrency(net, currency)}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <td className="py-3 pr-4 text-slate-800 dark:text-slate-100">Total</td>
            <td className="py-3 px-4 text-right text-emerald-600">{formatCurrency(totalIncome, currency)}</td>
            <td className="py-3 px-4 text-right text-rose-600">{formatCurrency(totalExpense, currency)}</td>
            <td className={`py-3 pl-4 text-right ${totalNet >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {totalNet >= 0 ? '+' : ''}{formatCurrency(totalNet, currency)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
