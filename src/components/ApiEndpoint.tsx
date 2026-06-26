import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { CURRENCY_RATES } from '../types';
import type { Transaction, FixedTransaction, Currency } from '../types';

const PASSIVE_CATEGORIES = ['Passive Income', 'Asset Royalties', 'Shorts Revenue', 'Game Sales'];
const FREEDOM_TIERS = [
  { label: 'PewDiePie Lite', min: 100_000_000 },
  { label: 'Comfort', min: 40_000_000 },
  { label: 'Lean', min: 15_000_000 },
];

function toIDR(amount: number, currency: Currency): number {
  return amount * CURRENCY_RATES[currency];
}

type ApiData =
  | { error: string; timestamp: string }
  | {
      snapshot: {
        liquid: number;
        monthlyBurn: number;
        bufferTarget: number;
        redLine: number;
        monthsOfBurn: number;
        perCurrency: {
          currency: string;
          income: number;
          expense: number;
          net: number;
          incomeIDR: number;
          expenseIDR: number;
          netIDR: number;
        }[];
        currentMonth: {
          income: number;
          expense: number;
          passiveIncome: number;
        };
        freedomTier: string | null;
      };
      timestamp: string;
    }
  | {
      transactions: Transaction[];
      fixedTransactions: FixedTransaction[];
      total: number;
      limit: number;
      offset: number;
      timestamp: string;
    };

export default function ApiEndpoint() {
  const params = new URLSearchParams(window.location.search);
  const type = params.get('type') || 'snapshot';
  const profile = params.get('profile') || localStorage.getItem('studio_finance_active_profile') || 'Business';
  const limit = Math.min(parseInt(params.get('limit') || '100', 10), 1000);
  const offset = parseInt(params.get('offset') || '0', 10);
  const dateFrom = params.get('date_from') || '';
  const dateTo = params.get('date_to') || '';

  const [data, setData] = useState<ApiData | null>(null);

  useEffect(() => {
    if (type === 'full') {
      loadFull();
    } else {
      loadSnapshot();
    }
  }, []);

  async function loadSnapshot() {
    try {
      const [txRes, fixedRes] = await Promise.all([
        supabase.from('transactions').select('*').eq('profile_name', profile),
        supabase.from('fixed_transactions').select('*').eq('profile_name', profile),
      ]);
      if (txRes.error) throw txRes.error;
      if (fixedRes.error) throw fixedRes.error;

      const transactions = (txRes.data || []) as Transaction[];
      const fixedTransactions = (fixedRes.data || []) as FixedTransaction[];

      const perCurrency: Record<string, { income: number; expense: number }> = {
        IDR: { income: 0, expense: 0 },
        USD: { income: 0, expense: 0 },
        USDT: { income: 0, expense: 0 },
      };
      for (const t of transactions) {
        if (t.category === 'Balance Move') continue;
        if (t.type === 'income') perCurrency[t.currency].income += t.amount;
        else perCurrency[t.currency].expense += t.amount;
      }

      const perCurrencySnapshot = Object.entries(perCurrency).map(([currency, { income, expense }]) => ({
        currency,
        income,
        expense,
        net: income - expense,
        incomeIDR: toIDR(income, currency as Currency),
        expenseIDR: toIDR(expense, currency as Currency),
        netIDR: toIDR(income - expense, currency as Currency),
      }));

      const liquid = perCurrencySnapshot.reduce((s, c) => s + c.netIDR, 0);

      const monthlyBurn = fixedTransactions
        .filter(t => t.type === 'expense')
        .reduce((s, t) => s + toIDR(t.amount, t.currency), 0);

      const currentMonth = new Date().toISOString().slice(0, 7);
      const cmTxs = transactions.filter(t => t.date.startsWith(currentMonth) && t.category !== 'Balance Move');
      const cmIncome = cmTxs.filter(t => t.type === 'income').reduce((s, t) => s + toIDR(t.amount, t.currency), 0);
      const cmExpense = cmTxs.filter(t => t.type === 'expense').reduce((s, t) => s + toIDR(t.amount, t.currency), 0);
      const cmPassive = cmTxs
        .filter(t => t.type === 'income' && PASSIVE_CATEGORIES.includes(t.category))
        .reduce((s, t) => s + toIDR(t.amount, t.currency), 0);

      const currentTier = FREEDOM_TIERS.find(t => cmPassive >= t.min);

      setData({
        snapshot: {
          liquid,
          monthlyBurn,
          bufferTarget: monthlyBurn * 13,
          redLine: monthlyBurn * 3,
          monthsOfBurn: monthlyBurn > 0 ? Math.round((liquid / monthlyBurn) * 10) / 10 : 0,
          perCurrency: perCurrencySnapshot,
          currentMonth: { income: cmIncome, expense: cmExpense, passiveIncome: cmPassive },
          freedomTier: currentTier?.label || null,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      setData({ error: String(err), timestamp: new Date().toISOString() });
    }
  }

  async function loadFull() {
    try {
      let txQuery = supabase
        .from('transactions')
        .select('*', { count: 'exact' })
        .eq('profile_name', profile);
      if (dateFrom) txQuery = txQuery.gte('date', dateFrom);
      if (dateTo) txQuery = txQuery.lte('date', dateTo);

      const [txRes, fixedRes] = await Promise.all([
        txQuery.order('date', { ascending: false }).range(offset, offset + limit - 1),
        supabase.from('fixed_transactions').select('*').eq('profile_name', profile).order('category', { ascending: true }),
      ]);
      if (txRes.error) throw txRes.error;
      if (fixedRes.error) throw fixedRes.error;

      setData({
        transactions: (txRes.data || []) as Transaction[],
        fixedTransactions: (fixedRes.data || []) as FixedTransaction[],
        total: txRes.count || 0,
        limit,
        offset,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      setData({ error: String(err), timestamp: new Date().toISOString() });
    }
  }

  return (
    <pre style={{ margin: 0, padding: 16, fontSize: 13, fontFamily: 'monospace', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
      {data === null ? '{"loading":true}' : JSON.stringify(data, null, 2)}
    </pre>
  );
}
