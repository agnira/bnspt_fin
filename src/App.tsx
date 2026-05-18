import { useState } from 'react';
import type { Currency, Transaction } from './types';
import { useSupabaseTransactions } from './hooks/useSupabaseTransactions';
import { useExchangeRates } from './hooks/useExchangeRates';
import AuthScreen from './components/AuthScreen';
import TransactionModal from './components/TransactionModal';
import TransactionForm from './components/TransactionForm';
import TransactionList from './components/TransactionList';
import Dashboard from './components/Dashboard';
import MonthlyReport from './components/MonthlyReport';
import FinanceChart from './components/FinanceChart';
import HealthMonitor from './components/HealthMonitor';

const CURRENCIES: Currency[] = ['IDR', 'USD', 'USDT'];

type Tab = 'dashboard' | 'report' | 'chart' | 'health';

export default function App() {
  const { transactions, loading, addTransaction, updateTransaction, deleteTransaction, getSummary, getMonthlyData, getCombinedSummary, getCombinedMonthlyData } = useSupabaseTransactions();
  useExchangeRates();
  const [authenticated, setAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [activeCurrency, setActiveCurrency] = useState<Currency>('IDR');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  if (!authenticated) {
    return <AuthScreen onAuthenticated={() => setAuthenticated(true)} />;
  }

  const monthlyData = getMonthlyData(activeCurrency);
  const summary = getSummary(activeCurrency);
  const combinedSummary = getCombinedSummary();
  const combinedMonthlyData = getCombinedMonthlyData();

  const isDashboard = activeTab === 'dashboard';

  const handleOpenAdd = () => {
    setEditingTx(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (t: Transaction) => {
    setEditingTx(t);
    setModalOpen(true);
  };

  const handleModalSubmit = async (data: Omit<Transaction, 'id'>) => {
    if (editingTx) {
      await updateTransaction(editingTx.id, data);
    } else {
      await addTransaction(data);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Studio Finance</h1>
            <p className="text-xs text-slate-400">Track income & expenses</p>
          </div>
          {!isDashboard && (
            <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
              {CURRENCIES.map(c => (
                <button
                  key={c}
                  onClick={() => setActiveCurrency(c)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    activeCurrency === c
                      ? 'bg-white text-slate-800 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400 text-sm">Loading...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-1 space-y-4">
              <button
                onClick={handleOpenAdd}
                className="w-full py-2.5 bg-indigo-600 text-white rounded-xl font-medium text-sm hover:bg-indigo-700 transition-colors shadow-sm"
              >
                + Add Transaction
              </button>

              {!isDashboard && (
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
                  <p className="text-xs text-slate-500 uppercase tracking-wider font-medium mb-2">Quick Summary</p>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Income</span>
                      <span className="font-semibold text-emerald-600">
                        {summary.totalIncome.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Expenses</span>
                      <span className="font-semibold text-rose-600">
                        {summary.totalExpense.toLocaleString()}
                      </span>
                    </div>
                    <div className="border-t border-slate-100 pt-1.5 flex justify-between">
                      <span className="text-slate-600">Net</span>
                      <span className={`font-bold ${summary.net >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {summary.net.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200">
                <div className="flex border-b border-slate-200">
                  {([['dashboard', 'Dashboard'], ['report', 'Report'], ['chart', 'Charts'], ['health', 'Health']] as const).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setActiveTab(key as Tab)}
                      className={`flex-1 py-3 text-sm font-medium transition-colors ${
                        activeTab === key
                          ? 'text-indigo-600 border-b-2 border-indigo-600'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="p-5">
                  {isDashboard ? (
                    <Dashboard summary={combinedSummary} monthlyData={combinedMonthlyData} transactions={transactions} />
                  ) : activeTab === 'report' ? (
                    <MonthlyReport data={monthlyData} currency={activeCurrency} />
                  ) : activeTab === 'chart' ? (
                    <FinanceChart monthlyData={monthlyData} transactions={transactions} currency={activeCurrency} />
                  ) : (
                    <HealthMonitor transactions={transactions} currency={activeCurrency} />
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-semibold text-slate-800">Transactions</h2>
                  <span className="text-xs text-slate-400">{transactions.length} records</span>
                </div>
                <TransactionList
                  transactions={isDashboard ? transactions : transactions.filter(t => t.currency === activeCurrency)}
                  onEdit={handleOpenEdit}
                  onDelete={deleteTransaction}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      <TransactionModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTx ? 'Edit Transaction' : 'Add Transaction'}
      >
        <TransactionForm
          initialData={editingTx}
          onSubmit={handleModalSubmit}
          onClose={() => setModalOpen(false)}
        />
      </TransactionModal>
    </div>
  );
}
