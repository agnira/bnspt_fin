import { useState, useEffect, useCallback } from 'react';
import type { Transaction, Currency } from '../types';
import { CURRENCY_RATES } from '../types';
import { supabase } from '../lib/supabase';

const CURRENCIES: Currency[] = ['IDR', 'USD', 'USDT'];

function toIDR(amount: number, currency: Currency): number {
  return amount * CURRENCY_RATES[currency];
}

export function useSupabaseTransactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .order('date', { ascending: false });
    if (!error && data) setTransactions(data as Transaction[]);
    setLoading(false);
  }

  const addTransaction = useCallback(async (t: Omit<Transaction, 'id'>) => {
    const { data, error } = await supabase
      .from('transactions')
      .insert({ ...t, description: t.description || '' })
      .select()
      .single();
    if (!error && data) {
      setTransactions(prev => [data as Transaction, ...prev]);
    }
  }, []);

  const updateTransaction = useCallback(async (id: string, t: Omit<Transaction, 'id'>) => {
    const { data, error } = await supabase
      .from('transactions')
      .update({ ...t, description: t.description || '' })
      .eq('id', id)
      .select()
      .single();
    if (!error && data) {
      setTransactions(prev => prev.map(x => (x.id === id ? (data as Transaction) : x)));
    }
  }, []);

  const deleteTransaction = useCallback(async (id: string) => {
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (!error) {
      setTransactions(prev => prev.filter(x => x.id !== id));
    }
  }, []);

  const getSummary = useCallback((currency: Currency, includeBalanceMoves = false) => {
    const filtered = transactions.filter(t => t.currency === currency && (includeBalanceMoves || t.category !== 'Balance Move'));
    const totalIncome = filtered.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const totalExpense = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { totalIncome, totalExpense, net: totalIncome - totalExpense };
  }, [transactions]);

  const getMonthlyData = useCallback((currency: Currency, includeBalanceMoves = false) => {
    const filtered = transactions.filter(t => t.currency === currency && (includeBalanceMoves || t.category !== 'Balance Move'));
    const map = new Map<string, { income: number; expense: number }>();
    for (const t of filtered) {
      const month = t.date.slice(0, 7);
      const entry = map.get(month) || { income: 0, expense: 0 };
      if (t.type === 'income') entry.income += t.amount;
      else entry.expense += t.amount;
      map.set(month, entry);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({ month, ...data }));
  }, [transactions]);

  const getCombinedSummary = useCallback((includeBalanceMoves = false) => {
    const perCurrency = CURRENCIES.map(c => {
      const txs = transactions.filter(t => t.currency === c && (includeBalanceMoves || t.category !== 'Balance Move'));
      const income = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      return {
        currency: c, income, expense, net: income - expense,
        incomeIDR: toIDR(income, c), expenseIDR: toIDR(expense, c), netIDR: toIDR(income - expense, c),
      };
    });
    const totalIncomeIDR = perCurrency.reduce((s, c) => s + c.incomeIDR, 0);
    const totalExpenseIDR = perCurrency.reduce((s, c) => s + c.expenseIDR, 0);
    return { perCurrency, totalIncomeIDR, totalExpenseIDR, netIDR: totalIncomeIDR - totalExpenseIDR };
  }, [transactions]);

  const getCombinedMonthlyData = useCallback((includeBalanceMoves = false) => {
    const map = new Map<string, { income: number; expense: number }>();
    for (const t of transactions) {
      if (!includeBalanceMoves && t.category === 'Balance Move') continue;
      const month = t.date.slice(0, 7);
      const entry = map.get(month) || { income: 0, expense: 0 };
      const amountIDR = toIDR(t.amount, t.currency);
      if (t.type === 'income') entry.income += amountIDR;
      else entry.expense += amountIDR;
      map.set(month, entry);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({ month, ...data }));
  }, [transactions]);

  return { transactions, loading, addTransaction, updateTransaction, deleteTransaction, getSummary, getMonthlyData, getCombinedSummary, getCombinedMonthlyData };
}
