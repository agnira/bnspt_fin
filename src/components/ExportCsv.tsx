import { useState, useMemo } from 'react';
import type { Transaction } from '../types';
import { exportToCSV, getUniqueMonths } from '../utils/export';

interface Props {
  transactions: Transaction[];
}

const MONTH_LABELS: Record<string, string> = {
  '01': 'Jan', '02': 'Feb', '03': 'Mar', '04': 'Apr', '05': 'May', '06': 'Jun',
  '07': 'Jul', '08': 'Aug', '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dec',
};

function formatMonthLabel(m: string): string {
  const [y, mm] = m.split('-');
  return `${MONTH_LABELS[mm] || mm} ${y}`;
}

export default function ExportCsv({ transactions }: Props) {
  const [month, setMonth] = useState('');
  const months = useMemo(() => getUniqueMonths(transactions), [transactions]);

  const handleExport = () => {
    const filtered = month
      ? transactions.filter(t => t.date.startsWith(month))
      : transactions;

    if (filtered.length === 0) return;

    const label = month ? `studio-finance-${month}` : `studio-finance-all`;
    const today = new Date().toISOString().slice(0, 10);
    exportToCSV(filtered, `${label}-${today}.csv`);
  };

  if (transactions.length === 0) return null;

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 space-y-3">
      <p className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider font-medium">Export CSV</p>
      <select
        value={month}
        onChange={e => setMonth(e.target.value)}
        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
      >
        <option value="">All months</option>
        {months.map(m => (
          <option key={m} value={m}>{formatMonthLabel(m)}</option>
        ))}
      </select>
      <button
        onClick={handleExport}
        className="w-full py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg font-medium text-sm hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
      >
        ↓ Export CSV
      </button>
    </div>
  );
}
