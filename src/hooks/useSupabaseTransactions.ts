import { useState, useEffect, useCallback } from 'react';
import type { Transaction, FixedTransaction, Currency } from '../types';
import { CURRENCY_RATES } from '../types';
import { supabase } from '../lib/supabase';

const CURRENCIES: Currency[] = ['IDR', 'USD', 'USDT'];

function toIDR(amount: number, currency: Currency): number {
  return amount * CURRENCY_RATES[currency];
}

export function useSupabaseTransactions(profileName: string) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [fixedTransactions, setFixedTransactions] = useState<FixedTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAll();
    loadFixed();
  }, [profileName]);

  async function loadAll() {
    setLoading(true);
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('profile_name', profileName)
      .order('date', { ascending: false });
    if (!error && data) setTransactions(data as Transaction[]);
    setLoading(false);
  }

  async function loadFixed() {
    const { data, error } = await supabase
      .from('fixed_transactions')
      .select('*')
      .eq('profile_name', profileName)
      .order('category', { ascending: true });
    if (!error && data) setFixedTransactions(data as FixedTransaction[]);
  }

  const addTransaction = useCallback(async (t: Omit<Transaction, 'id'>) => {
    const { data, error } = await supabase
      .from('transactions')
      .insert({ ...t, profile_name: profileName, description: t.description || '' })
      .select()
      .single();
    if (!error && data) {
      setTransactions(prev => [data as Transaction, ...prev]);
    }
  }, [profileName]);

  const updateTransaction = useCallback(async (id: string, t: Omit<Transaction, 'id'>) => {
    const { data, error } = await supabase
      .from('transactions')
      .update({ ...t, profile_name: profileName, description: t.description || '' })
      .eq('id', id)
      .select()
      .single();
    if (!error && data) {
      setTransactions(prev => prev.map(x => (x.id === id ? (data as Transaction) : x)));
    }
  }, [profileName]);

  const deleteTransaction = useCallback(async (id: string) => {
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (!error) {
      setTransactions(prev => prev.filter(x => x.id !== id));
    }
  }, []);

  const addFixedTransaction = useCallback(async (t: Omit<FixedTransaction, 'id'>) => {
    const { data, error } = await supabase
      .from('fixed_transactions')
      .insert({ ...t, profile_name: profileName, description: t.description || '' })
      .select()
      .single();
    if (!error && data) {
      setFixedTransactions(prev => [...prev, data as FixedTransaction]);
    }
  }, [profileName]);

  const updateFixedTransaction = useCallback(async (id: string, t: Omit<FixedTransaction, 'id'>) => {
    const { data, error } = await supabase
      .from('fixed_transactions')
      .update({ ...t, profile_name: profileName, description: t.description || '' })
      .eq('id', id)
      .select()
      .single();
    if (!error && data) {
      setFixedTransactions(prev => prev.map(x => (x.id === id ? (data as FixedTransaction) : x)));
    }
  }, [profileName]);

  const deleteFixedTemplate = useCallback(async (id: string) => {
    const { error } = await supabase.from('fixed_transactions').delete().eq('id', id);
    if (!error) {
      setFixedTransactions(prev => prev.filter(x => x.id !== id));
    }
  }, []);

  const toggleFixedForMonth = useCallback(async (
    fixedId: string,
    year: number,
    month: number,
    checked: boolean,
    template: { type: Transaction['type']; amount: number; currency: Currency; category: string; description: string },
  ) => {
    const monthStr = String(month).padStart(2, '0');
    if (checked) {
      const now = new Date();
      const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
      const day = isCurrentMonth ? String(now.getDate()).padStart(2, '0') : '01';
      const date = `${year}-${monthStr}-${day}`;
      const { data, error } = await supabase
        .from('transactions')
        .insert({
          type: template.type,
          amount: template.amount,
          currency: template.currency,
          category: template.category,
          description: template.description || '',
          date,
          fixed_id: fixedId,
          profile_name: profileName,
        })
        .select()
        .single();
      if (!error && data) {
        setTransactions(prev => [data as Transaction, ...prev]);
      }
    } else {
      const { data: toDelete, error: findErr } = await supabase
        .from('transactions')
        .select('id')
        .eq('fixed_id', fixedId)
        .eq('profile_name', profileName)
        .gte('date', `${year}-${monthStr}-01`)
        .lte('date', `${year}-${monthStr}-31`);
      if (!findErr && toDelete && toDelete.length > 0) {
        const ids = toDelete.map(t => t.id);
        await supabase.from('transactions').delete().in('id', ids);
        setTransactions(prev => prev.filter(t => !ids.includes(t.id)));
      }
    }
  }, [profileName]);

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

  return { transactions, loading, addTransaction, updateTransaction, deleteTransaction, getSummary, getMonthlyData, getCombinedSummary, getCombinedMonthlyData, fixedTransactions, addFixedTransaction, updateFixedTransaction, deleteFixedTemplate, toggleFixedForMonth };
}
