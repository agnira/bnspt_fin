export type Currency = 'IDR' | 'USD' | 'USDT';

export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  currency: Currency;
  category: string;
  description: string;
  date: string;
  fixed_id?: string | null;
  profile_name?: string;
}

export interface FixedTransaction {
  id: string;
  type: TransactionType;
  amount: number;
  currency: Currency;
  category: string;
  description: string;
  profile_name?: string;
}

export const INCOME_CATEGORIES = [
  'Studio Income',
  'Balance Move',
  'Project Payment',
  'Freelance',
  'Commission',
  'Passive Income',
  'Asset Royalties',
  'Shorts Revenue',
  'Game Sales',
  'Other Income',
];

export const EXPENSE_CATEGORIES = [
  'Balance Move',
  'Equipment',
  'Software',
  'Rent',
  'Utilities',
  'Marketing',
  'Owner Draw',
  'Salary',
  'Office Supplies',
  'Food & Drinks',
  'Travel',
  'Other Expense',
];

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  IDR: 'Rp',
  USD: '$',
  USDT: '₮',
};

export const CURRENCY_RATES: Record<Currency, number> = {
  IDR: 1,
  USD: 16500,
  USDT: 16500,
};
