import { useState, useEffect, useRef } from 'react';
import type { Currency, TransactionType, FixedTransaction, Transaction } from '../types';
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES, CURRENCY_SYMBOLS } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  fixedTransactions: FixedTransaction[];
  transactions: Transaction[];
  onAddFixed: (data: Omit<FixedTransaction, 'id'>) => Promise<void>;
  onUpdateFixed: (id: string, data: Omit<FixedTransaction, 'id'>) => Promise<void>;
  onDeleteFixed: (id: string) => Promise<void>;
  onToggleFixed: (
    fixedId: string,
    year: number,
    month: number,
    checked: boolean,
    template: { type: TransactionType; amount: number; currency: Currency; category: string; description: string },
  ) => Promise<void>;
}

export default function FixedTransactionModal({
  isOpen, onClose, fixedTransactions, transactions,
  onAddFixed, onUpdateFixed, onDeleteFixed, onToggleFixed,
}: Props) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [adding, setAdding] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('IDR');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      const handleKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      document.addEventListener('keydown', handleKey);
      return () => {
        document.removeEventListener('keydown', handleKey);
        document.body.style.overflow = '';
      };
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const monthStr = String(month).padStart(2, '0');
  const checkedIds = new Set(
    transactions
      .filter(t => t.fixed_id && t.date.startsWith(`${year}-${monthStr}`))
      .map(t => t.fixed_id as string),
  );

  const months = Array.from({ length: 12 }, (_, i) => {
    const m = i + 1;
    return { value: m, label: new Date(year, m - 1).toLocaleDateString('en-US', { month: 'long' }) };
  });

  const clearFields = () => {
    setType('expense');
    setAmount('');
    setCurrency('IDR');
    setCategory('');
    setDescription('');
  };

  const closeForm = () => {
    clearFields();
    setAdding(false);
    setEditId(null);
  };

  const handleEdit = (item: FixedTransaction) => {
    setEditId(item.id);
    setType(item.type);
    setAmount(String(item.amount));
    setCurrency(item.currency);
    setCategory(item.category);
    setDescription(item.description);
    setAdding(false);
  };

  const handleSubmit = async () => {
    if (!amount || !category) return;
    const data = { type, amount: parseFloat(amount), currency, category, description };
    if (editId) {
      await onUpdateFixed(editId, data);
    } else {
      await onAddFixed(data);
    }
    closeForm();
  };

  const handleDelete = async (id: string) => {
    await onDeleteFixed(id);
    setConfirmDelete(null);
    if (editId === id) closeForm();
  };

  const handleToggle = async (fixedId: string, checked: boolean) => {
    const template = fixedTransactions.find(f => f.id === fixedId);
    if (!template) return;
    await onToggleFixed(fixedId, year, month, checked, {
      type: template.type,
      amount: template.amount,
      currency: template.currency,
      category: template.category,
      description: template.description,
    });
  };

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div
      ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
    >
      <div className="bg-white dark:bg-slate-800 dark:border dark:border-slate-700 rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 pt-5 pb-2">
          <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Fixed Monthly Items</h2>
          <button
            onClick={onClose}
            className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="px-6 pb-5 space-y-4">
          <div className="flex gap-3 items-center">
            <select
              value={month}
              onChange={e => setMonth(Number(e.target.value))}
              className="px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            >
              {months.map(m => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
            <select
              value={year}
              onChange={e => setYear(Number(e.target.value))}
              className="px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            >
              {Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i).map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            {fixedTransactions.length === 0 && !adding && (
              <p className="text-sm text-slate-400 dark:text-slate-500 text-center py-6">No fixed items yet.</p>
            )}
            {fixedTransactions.map(item => {
              const isEditing = editId === item.id;
              return (
                <div key={item.id}>
                  {isEditing ? (
                    <div className="border border-indigo-200 dark:border-indigo-700 rounded-xl p-4 space-y-3 bg-indigo-50/50 dark:bg-indigo-900/20">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => { setType('income'); setCategory(''); }}
                          className={`flex-1 py-1.5 rounded-lg font-medium text-xs transition-colors ${
                            type === 'income'
                              ? 'bg-emerald-500 text-white'
                              : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Income
                        </button>
                        <button
                          type="button"
                          onClick={() => { setType('expense'); setCategory(''); }}
                          className={`flex-1 py-1.5 rounded-lg font-medium text-xs transition-colors ${
                            type === 'expense'
                              ? 'bg-rose-500 text-white'
                              : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Expense
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="number"
                          step="any"
                          value={amount}
                          onChange={e => setAmount(e.target.value)}
                          placeholder="Amount"
                          required
                          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                        />
                        <select
                          value={currency}
                          onChange={e => setCurrency(e.target.value as Currency)}
                          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                        >
                          <option value="IDR">IDR - Rp</option>
                          <option value="USD">USD - $</option>
                          <option value="USDT">USDT - ₮</option>
                        </select>
                      </div>
                      <select
                        value={category}
                        onChange={e => setCategory(e.target.value)}
                        required
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                      >
                        <option value="">Select category</option>
                        {categories.map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={description}
                        onChange={e => setDescription(e.target.value)}
                        placeholder="Optional note..."
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={closeForm}
                          className="flex-1 py-2 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg font-medium text-xs hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleSubmit}
                          className="flex-1 py-2 bg-indigo-600 text-white rounded-lg font-medium text-xs hover:bg-indigo-700 transition-colors"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 px-3 py-2.5 bg-white dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 transition-colors">
                      <input
                        type="checkbox"
                        checked={checkedIds.has(item.id)}
                        onChange={e => handleToggle(item.id, e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-400 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-semibold ${item.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {item.type === 'income' ? '+' : '-'}{CURRENCY_SYMBOLS[item.currency]} {item.amount.toLocaleString()}
                          </span>
                          <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 font-medium">
                            {item.currency}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {item.category}{item.description ? ` · ${item.description}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleEdit(item)}
                          className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                          title="Edit"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        {confirmDelete === item.id ? (
                          <div className="flex gap-1">
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="p-1.5 text-rose-500 hover:text-rose-700 bg-rose-50 dark:bg-rose-900/30 rounded-lg text-xs font-medium transition-colors"
                            >
                              Delete
                            </button>
                            <button
                              onClick={() => setConfirmDelete(null)}
                              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg text-xs transition-colors"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDelete(item.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                            title="Delete"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {adding && !editId && (
            <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => { setType('income'); setCategory(''); }}
                  className={`flex-1 py-1.5 rounded-lg font-medium text-xs transition-colors ${
                    type === 'income'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Income
                </button>
                <button
                  type="button"
                  onClick={() => { setType('expense'); setCategory(''); }}
                  className={`flex-1 py-1.5 rounded-lg font-medium text-xs transition-colors ${
                    type === 'expense'
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Expense
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  step="any"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  placeholder="Amount"
                  required
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
                <select
                  value={currency}
                  onChange={e => setCurrency(e.target.value as Currency)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  <option value="IDR">IDR - Rp</option>
                  <option value="USD">USD - $</option>
                  <option value="USDT">USDT - ₮</option>
                </select>
              </div>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
              >
                <option value="">Select category</option>
                {categories.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="text"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Optional note..."
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
              <div className="flex gap-2">
                <button
                  onClick={closeForm}
                  className="flex-1 py-2 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg font-medium text-xs hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  className="flex-1 py-2 bg-indigo-600 text-white rounded-lg font-medium text-xs hover:bg-indigo-700 transition-colors"
                >
                  Add
                </button>
              </div>
            </div>
          )}

          {!adding && !editId && (
            <button
              onClick={() => { clearFields(); setAdding(true); setEditId(null); }}
              className="w-full py-2.5 border-2 border-dashed border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 rounded-xl font-medium text-sm hover:border-indigo-400 hover:text-indigo-500 transition-colors"
            >
              + Add Fixed Item
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
