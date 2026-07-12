import type { Currency } from '../types';
import { CURRENCY_SYMBOLS } from '../types';

export function formatCurrency(amount: number, currency: Currency): string {
  const symbol = CURRENCY_SYMBOLS[currency];
  if (currency === 'IDR') {
    return `${symbol} ${Math.round(amount).toLocaleString('id-ID')}`;
  }
  return `${symbol} ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getMonthLabel(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function formatPercentage(pct: number): string {
  return `${pct.toFixed(1)}%`;
}

export function formatCompactCurrency(amount: number, currency: Currency): string {
  const symbol = CURRENCY_SYMBOLS[currency];
  if (currency !== 'IDR') return formatCurrency(amount, currency);
  const rounded = Math.round(amount);
  if (rounded >= 1_000_000_000) return `${symbol} ${(rounded / 1_000_000_000).toFixed(1)} M`;
  if (rounded >= 1_000_000) return `${symbol} ${(rounded / 1_000_000).toFixed(1)} jt`;
  if (rounded >= 1_000) return `${symbol} ${rounded.toLocaleString('id-ID')}`;
  return `${symbol} ${rounded}`;
}
