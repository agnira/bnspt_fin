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

export interface LevelDefinition {
  level: number;
  title: string;
  xp_required: number;
  badge_emoji: string;
}

export type Tier = 'bronze' | 'silver' | 'gold' | 'platinum' | null;

export type XpReason =
  | 'monthly_target_bronze'
  | 'monthly_target_silver'
  | 'monthly_target_gold'
  | 'monthly_target_platinum'
  | 'overachievement_bonus'
  | 'streak_bonus'
  | 'level_up_bonus';

export type RewardType = 'jajan' | 'off_day' | 'steam_game' | 'title_flair';

export type RewardStatus = 'available' | 'claimed' | 'expired';

export interface GamificationState {
  id: string;
  level: number;
  title: string;
  total_xp: number;
  current_streak: number;
  best_streak: number;
  last_month_result: Tier;
  last_evaluated_month: string | null;
  profile_name: string;
  updated_at: string;
}

export interface XpLogEntry {
  id: string;
  date: string;
  month: string;
  amount: number;
  reason: XpReason;
  detail: string;
  profile_name: string;
  created_at: string;
}

export interface RewardLogEntry {
  id: string;
  date: string;
  month: string;
  tier: Tier;
  reward_type: RewardType;
  reward_label: string;
  nominal: number;
  currency: Currency;
  status: RewardStatus;
  claimed_at: string | null;
  profile_name: string;
}

export interface EvaluationResult {
  month: string;
  income: number;
  monthly_burn: number;
  income_vs_burn: number;
  tier: Tier;
  tier_label: string;
  tier_emoji: string;
  burn_covered: boolean;
  xp_earned: number;
  streak_bonus: number;
  total_xp_added: number;
  new_level: number;
  new_title: string;
  new_streak: number;
  rewards: { reward_type: RewardType; nominal: number; label: string }[];
  xp_breakdown: { reason: XpReason; amount: number; detail: string }[];
}

export interface XpHistoryPoint {
  month: string;
  xp: number;
}
