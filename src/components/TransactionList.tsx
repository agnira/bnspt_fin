import { useState, useMemo } from 'react';
import type { Transaction } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { getUniqueMonths } from '../utils/export';

interface Props {
  transactions: Transaction[];
  onEdit: (t: Transaction) => void;
  onDelete: (id: string) => void;
}

const MONTH_LABELS: Record<string, string> = {
  '01': 'Jan', '02': 'Feb', '03': 'Mar', '04': 'Apr', '05': 'May', '06': 'Jun',
  '07': 'Jul', '08': 'Aug', '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dec',
};

function fmtMonth(m: string): string {
  const [y, mm] = m.split('-');
  return `${MONTH_LABELS[mm] || mm} ${y}`;
}

const PAGE_SIZES = [10, 15, 25, 50];

export default function TransactionList({ transactions, onEdit, onDelete }: Props) {
  const [filterMonth, setFilterMonth] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(15);

  const months = useMemo(() => getUniqueMonths(transactions), [transactions]);

  const filtered = useMemo(() => {
    let list = [...transactions];
    if (filterMonth) {
      list = list.filter(t => t.date.startsWith(filterMonth));
    }
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, filterMonth]);

  const totalPages = Math.ceil(filtered.length / pageSize);
  const safePage = Math.min(page, Math.max(0, totalPages - 1));
  const start = safePage * pageSize;
  const end = start + pageSize;
  const paged = filtered.slice(start, end);

  const handleMonthChange = (val: string) => {
    setFilterMonth(val);
    setPage(0);
  };

  if (transactions.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 text-center text-slate-400 dark:text-slate-500">
        No transactions yet.
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-100 dark:border-slate-700">
        <div className="flex items-center gap-2">
          <select
            value={filterMonth}
            onChange={e => handleMonthChange(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            <option value="">All months</option>
            {months.map(m => (
              <option key={m} value={m}>{fmtMonth(m)}</option>
            ))}
          </select>
          {filterMonth && (
            <button
              onClick={() => handleMonthChange('')}
              className="text-xs text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300"
            >
              Clear
            </button>
          )}
        </div>
        <span className="text-xs text-slate-400 dark:text-slate-500">{filtered.length} records</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-700/50">
            <tr>
              <th className="text-left py-2.5 px-3 font-medium text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">Date</th>
              <th className="text-left py-2.5 px-3 font-medium text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">Type</th>
              <th className="text-left py-2.5 px-3 font-medium text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">Category</th>
              <th className="text-left py-2.5 px-3 font-medium text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">Description</th>
              <th className="text-right py-2.5 px-3 font-medium text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">Amount</th>
              <th className="text-center py-2.5 px-3 font-medium text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">Cur</th>
              <th className="text-center py-2.5 px-3 font-medium text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 dark:text-slate-500 text-sm">
                  No transactions match this filter.
                </td>
              </tr>
            ) : (
              paged.map(t => (
                <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap text-xs">{formatDate(t.date)}</td>
                  <td className="py-2.5 px-3">
                    <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full ${
                      t.type === 'income' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    }`}>
                      {t.type === 'income' ? 'IN' : 'EX'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 whitespace-nowrap">{t.category}</td>
                  <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 max-w-[160px] truncate">{t.description || '—'}</td>
                  <td className={`py-2.5 px-3 text-right whitespace-nowrap font-medium ${
                    t.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                  }`}>
                    {t.type === 'income' ? '+' : '-'}{formatCurrency(t.amount, t.currency)}
                  </td>
                  <td className="py-2.5 px-3 text-center text-slate-500 dark:text-slate-400 text-xs">{t.currency}</td>
                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                    <button
                      onClick={() => onEdit(t)}
                      className="text-indigo-500 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 text-xs font-medium mr-2"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => onDelete(t.id)}
                      className="text-slate-400 dark:text-slate-500 hover:text-red-500 dark:hover:text-red-400 text-xs font-medium"
                    >
                      Del
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-700 text-sm">
          <select
            value={pageSize}
            onChange={e => { setPageSize(Number(e.target.value)); setPage(0); }}
            className="px-2 py-1 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            {PAGE_SIZES.map(s => (
              <option key={s} value={s}>{s} per page</option>
            ))}
          </select>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {start + 1}–{Math.min(end, filtered.length)} of {filtered.length}
            </span>
            <div className="flex gap-1">
              <button
                onClick={() => setPage(p => Math.max(0, p - 1))}
                disabled={safePage === 0}
                className="px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-600 disabled:opacity-30 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                « Prev
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                disabled={safePage >= totalPages - 1}
                className="px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-600 disabled:opacity-30 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                Next »
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
