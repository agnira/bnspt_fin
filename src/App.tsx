import { useState, useCallback, useRef, useEffect } from 'react';
import type { Currency, Transaction } from './types';
import { useSupabaseTransactions } from './hooks/useSupabaseTransactions';
import { useExchangeRates } from './hooks/useExchangeRates';
import AuthScreen from './components/AuthScreen';
import TransactionModal from './components/TransactionModal';
import TransactionForm from './components/TransactionForm';
import FixedTransactionModal from './components/FixedTransactionModal';
import TransactionList from './components/TransactionList';
import Dashboard from './components/Dashboard';
import MonthlyReport from './components/MonthlyReport';
import FinanceChart from './components/FinanceChart';
import HealthMonitor from './components/HealthMonitor';
import GoalsDashboard from './components/GoalsDashboard';
import GamificationDashboard from './components/GamificationDashboard';
import InvestmentDashboard from './components/InvestmentDashboard';
import ApiEndpoint from './components/ApiEndpoint';
import ExportCsv from './components/ExportCsv';
import ProfileManager from './components/ProfileManager';
import { useTheme } from './hooks/useTheme';
import ThemeToggle from './components/ThemeToggle';

const STORAGE_KEY = 'studio_finance_profiles';
const ACTIVE_KEY = 'studio_finance_active_profile';

function loadProfiles(): string[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) return JSON.parse(data);
  } catch {}
  return ['Personal'];
}

function saveProfiles(profiles: string[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
}

function loadActiveProfile(fallback: string[]): string {
  const saved = localStorage.getItem(ACTIVE_KEY);
  if (saved && fallback.includes(saved)) return saved;
  return fallback[0];
}

const CURRENCIES: Currency[] = ['IDR', 'USD', 'USDT'];

type Tab = 'dashboard' | 'report' | 'chart' | 'health' | 'goals' | 'investment' | 'gamification';

export default function App() {
  const apiParams = new URLSearchParams(window.location.search);
  if (apiParams.get('format') === 'json') {
    return <ApiEndpoint />;
  }

  const [profiles, setProfiles] = useState<string[]>(() => loadProfiles());
  const [activeProfile, setActiveProfile] = useState(() => loadActiveProfile(profiles));
  const [profileManagerOpen, setProfileManagerOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const { transactions, loading, addTransaction, updateTransaction, deleteTransaction, getSummary, getMonthlyData, getCombinedSummary, getCombinedMonthlyData, fixedTransactions, addFixedTransaction, updateFixedTransaction, deleteFixedTemplate, toggleFixedForMonth } = useSupabaseTransactions(activeProfile);
  useExchangeRates();
  const [authenticated, setAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [activeCurrency, setActiveCurrency] = useState<Currency>('IDR');
  const [modalOpen, setModalOpen] = useState(false);
  const [fixedModalOpen, setFixedModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [showBalanceMoves, setShowBalanceMoves] = useState(false);
  const { theme, toggleTheme } = useTheme();

  const handleSelectProfile = useCallback((name: string) => {
    setActiveProfile(name);
    localStorage.setItem(ACTIVE_KEY, name);
  }, []);

  const handleAddProfile = useCallback((name: string) => {
    const next = [...profiles, name];
    setProfiles(next);
    saveProfiles(next);
  }, [profiles]);

  const handleRenameProfile = useCallback((oldName: string, newName: string) => {
    const next = profiles.map(p => p === oldName ? newName : p);
    setProfiles(next);
    saveProfiles(next);
    if (activeProfile === oldName) {
      setActiveProfile(newName);
      localStorage.setItem(ACTIVE_KEY, newName);
    }
  }, [profiles, activeProfile]);

  const handleDeleteProfile = useCallback((name: string) => {
    const next = profiles.filter(p => p !== name);
    setProfiles(next);
    saveProfiles(next);
    if (activeProfile === name) {
      const fallback = next[0];
      setActiveProfile(fallback);
      localStorage.setItem(ACTIVE_KEY, fallback);
    }
  }, [profiles, activeProfile]);

  if (!authenticated) {
    return <AuthScreen onAuthenticated={() => setAuthenticated(true)} />;
  }

  const monthlyData = getMonthlyData(activeCurrency, showBalanceMoves);
  const summary = getSummary(activeCurrency, showBalanceMoves);
  const combinedSummary = getCombinedSummary(showBalanceMoves);
  const combinedMonthlyData = getCombinedMonthlyData(showBalanceMoves);

  const isDashboard = activeTab === 'dashboard';

  const summaryTransactions = showBalanceMoves
    ? transactions
    : transactions.filter(t => t.category !== 'Balance Move');

  const baseTransactions = isDashboard ? transactions : transactions.filter(t => t.currency === activeCurrency);
  const visibleTransactions = showBalanceMoves
    ? baseTransactions
    : baseTransactions.filter(t => t.category !== 'Balance Move');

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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100">Studio Finance</h1>
              <div ref={profileRef} className="relative">
                <button
                  onClick={() => setProfileDropdownOpen(o => !o)}
                  className="flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 rounded-md hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                >
                  {activeProfile}
                  <svg className={`w-3 h-3 transition-transform ${profileDropdownOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {profileDropdownOpen && (
                  <div className="absolute top-full left-0 mt-1 w-40 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl shadow-lg z-20 overflow-hidden">
                    {profiles.map(name => (
                      <button
                        key={name}
                        onClick={() => { handleSelectProfile(name); setProfileDropdownOpen(false); }}
                        className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                          name === activeProfile
                            ? 'text-indigo-600 dark:text-indigo-400 font-medium'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-600'
                        }`}
                      >
                        {name}
                      </button>
                    ))}
                    <div className="border-t border-slate-200 dark:border-slate-600">
                      <button
                        onClick={() => { setProfileManagerOpen(true); setProfileDropdownOpen(false); }}
                        className="w-full text-left px-3 py-2 text-sm text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors"
                      >
                        Manage Profiles...
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-400">Track income & expenses</p>
          </div>
          <div className="flex items-center gap-2">
            {!isDashboard && (
              <div className="flex gap-1 bg-slate-100 dark:bg-slate-700 rounded-lg p-1">
                {CURRENCIES.map(c => (
                  <button
                    key={c}
                    onClick={() => setActiveCurrency(c)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      activeCurrency === c
                        ? 'bg-white dark:bg-slate-600 text-slate-800 dark:text-slate-100 shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400 dark:text-slate-500 text-sm">Loading...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-1 space-y-4">
              <button
                onClick={handleOpenAdd}
                className="w-full py-2.5 bg-indigo-600 text-white rounded-xl font-medium text-sm hover:bg-indigo-700 transition-colors shadow-sm"
              >
                + Add Transaction
              </button>

              <button
                onClick={() => setFixedModalOpen(true)}
                className="w-full py-2.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-medium text-sm hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors shadow-sm border border-slate-200 dark:border-slate-600"
              >
                Fixed Monthly
              </button>

              <ExportCsv transactions={transactions} />

              <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showBalanceMoves}
                  onChange={e => setShowBalanceMoves(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-400"
                />
                Show Balance Moves
              </label>

              {!isDashboard && (
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider font-medium mb-2">Quick Summary</p>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-600 dark:text-slate-300">Income</span>
                      <span className="font-semibold text-emerald-600">
                        {summary.totalIncome.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600 dark:text-slate-300">Expenses</span>
                      <span className="font-semibold text-rose-600">
                        {summary.totalExpense.toLocaleString()}
                      </span>
                    </div>
                    <div className="border-t border-slate-100 dark:border-slate-700 pt-1.5 flex justify-between">
                      <span className="text-slate-600 dark:text-slate-300">Net</span>
                      <span className={`font-bold ${summary.net >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {summary.net.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex border-b border-slate-200 dark:border-slate-700">
                  {([['dashboard', 'Dashboard'], ['report', 'Report'], ['chart', 'Charts'], ['health', 'Health'], ['goals', 'Goals'], ['investment', 'Invest'], ['gamification', 'Gamification']] as const).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setActiveTab(key as Tab)}
                      className={`flex-1 py-3 text-sm font-medium transition-colors ${
                        activeTab === key
                          ? 'text-indigo-600 border-b-2 border-indigo-600'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="p-5">
                  {isDashboard ? (
                    <Dashboard summary={combinedSummary} monthlyData={combinedMonthlyData} transactions={summaryTransactions} fixedTransactions={fixedTransactions} />
                  ) : activeTab === 'report' ? (
                    <MonthlyReport data={monthlyData} currency={activeCurrency} />
                  ) : activeTab === 'chart' ? (
                    <FinanceChart monthlyData={monthlyData} transactions={summaryTransactions} currency={activeCurrency} />
                  ) : activeTab === 'goals' ? (
                    <GoalsDashboard
                      transactions={summaryTransactions}
                      fixedTransactions={fixedTransactions}
                      monthlyData={combinedMonthlyData}
                      netIDR={combinedSummary.netIDR}
                    />
                  ) : activeTab === 'investment' ? (
                    <InvestmentDashboard
                      transactions={summaryTransactions}
                      fixedTransactions={fixedTransactions}
                      netIDR={combinedSummary.netIDR}
                      profileName={activeProfile}
                    />
                  ) : activeTab === 'gamification' ? (
                    <GamificationDashboard
                      transactions={summaryTransactions}
                      fixedTransactions={fixedTransactions}
                      profileName={activeProfile}
                    />
                  ) : (
                    <HealthMonitor transactions={summaryTransactions} currency={activeCurrency} />
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Transactions</h2>
                  <span className="text-xs text-slate-400 dark:text-slate-500">{visibleTransactions.length} records</span>
                </div>
                <TransactionList
                  transactions={visibleTransactions}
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

      <FixedTransactionModal
        isOpen={fixedModalOpen}
        onClose={() => setFixedModalOpen(false)}
        fixedTransactions={fixedTransactions}
        transactions={transactions}
        onAddFixed={addFixedTransaction}
        onUpdateFixed={updateFixedTransaction}
        onDeleteFixed={deleteFixedTemplate}
        onToggleFixed={toggleFixedForMonth}
      />

      <ProfileManager
        isOpen={profileManagerOpen}
        onClose={() => setProfileManagerOpen(false)}
        profiles={profiles}
        activeProfile={activeProfile}
        onSelect={handleSelectProfile}
        onAdd={handleAddProfile}
        onRename={handleRenameProfile}
        onDelete={handleDeleteProfile}
      />
    </div>
  );
}
