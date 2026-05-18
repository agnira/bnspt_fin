import type { Transaction } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';

interface Props {
  transactions: Transaction[];
  onEdit: (t: Transaction) => void;
  onDelete: (id: string) => void;
}

export default function TransactionList({ transactions, onEdit, onDelete }: Props) {
  if (transactions.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center text-slate-400">
        No transactions yet.
      </div>
    );
  }

  const sorted = [...transactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="overflow-x-auto max-h-96 overflow-y-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 sticky top-0">
            <tr>
              <th className="text-left py-2.5 px-3 font-medium text-slate-500 text-xs uppercase tracking-wider">Date</th>
              <th className="text-left py-2.5 px-3 font-medium text-slate-500 text-xs uppercase tracking-wider">Type</th>
              <th className="text-left py-2.5 px-3 font-medium text-slate-500 text-xs uppercase tracking-wider">Category</th>
              <th className="text-left py-2.5 px-3 font-medium text-slate-500 text-xs uppercase tracking-wider">Description</th>
              <th className="text-right py-2.5 px-3 font-medium text-slate-500 text-xs uppercase tracking-wider">Amount</th>
              <th className="text-center py-2.5 px-3 font-medium text-slate-500 text-xs uppercase tracking-wider">Cur</th>
              <th className="text-center py-2.5 px-3 font-medium text-slate-500 text-xs uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sorted.map(t => (
              <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap text-xs">{formatDate(t.date)}</td>
                <td className="py-2.5 px-3">
                  <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full ${
                    t.type === 'income' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                  }`}>
                    {t.type === 'income' ? 'IN' : 'EX'}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{t.category}</td>
                <td className="py-2.5 px-3 text-slate-500 max-w-[160px] truncate">{t.description || '—'}</td>
                <td className={`py-2.5 px-3 text-right whitespace-nowrap font-medium ${
                  t.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                }`}>
                  {t.type === 'income' ? '+' : '-'}{formatCurrency(t.amount, t.currency)}
                </td>
                <td className="py-2.5 px-3 text-center text-slate-500 text-xs">{t.currency}</td>
                <td className="py-2.5 px-3 text-center whitespace-nowrap">
                  <button
                    onClick={() => onEdit(t)}
                    className="text-indigo-500 hover:text-indigo-700 text-xs font-medium mr-2"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => onDelete(t.id)}
                    className="text-slate-400 hover:text-red-500 text-xs font-medium"
                  >
                    Del
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
