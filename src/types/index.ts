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
  | 'level_up_bonus'
  | 'investment_contribution'
  | 'buffer_milestone'
  | 'first_investment'
  | 'consistent_investor';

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

export type InvestmentAssetType = 'pasar_uang' | 'sbn' | 'emas' | 'idx30' | 'usdt';

export type IncomeTier = 'survival' | 'stable' | 'growth' | 'buffer_maxed';

export interface InvestmentAccount {
  id: string;
  profile_name: string;
  name: string;
  type: InvestmentAssetType;
  platform: string | null;
  currency: Currency;
  target_allocation_pct: number | null;
  is_buffer: boolean;
  is_active: boolean;
  created_at: string;
}

export interface InvestmentContribution {
  id: string;
  profile_name: string;
  account_id: string;
  transaction_date: string;
  amount: number;
  currency: Currency;
  rate_idr: number | null;
  amount_idr: number;
  income_that_month: number | null;
  tier_at_contribution: IncomeTier | null;
  notes: string | null;
  created_at: string;
}

export interface PortfolioValuation {
  id: string;
  profile_name: string;
  account_id: string;
  valuation_date: string;
  total_value: number;
  cost_basis: number | null;
  currency: Currency;
  rate_idr: number | null;
  value_idr: number;
  source: string;
  created_at: string;
}

export interface AllocationResult {
  tier: IncomeTier;
  fixed_expenses: number;
  excess_income: number;
  allocation: {
    expenses: number;
    buffer: number;
    investment: number;
    reward: number;
  };
  investment_percentage: number;
  buffer_progress: {
    current: number;
    target: number;
    percentage: number;
    months_covered: number;
    months_remaining: number;
  };
}

export interface MarketData {
  idx30: { price: number; change_pct: number | null; updated_at: string | null };
  usd_idr: number;
  inflation_rate: number;
  sbn_avg_yield: number;
  gold_idr_per_gram: number;
  usdt_idr: number;
  last_updated: string | null;
}

export interface InvestmentSignal {
  asset: InvestmentAssetType;
  signal: 'BUY' | 'HOLD' | 'CAUTION';
  reason: string;
  recommended_action: string;
}

export interface PortfolioSummary {
  total_value_idr: number;
  total_cost_basis: number;
  total_gain_loss: number;
  total_gain_loss_pct: number;
  allocation: {
    type: InvestmentAssetType;
    value: number;
    pct: number;
  }[];
  retirement_progress: {
    current: number;
    target: number;
    percentage: number;
    projected_date: string | null;
  };
  buffer_progress: {
    current: number;
    target: number;
    percentage: number;
    months_covered: number;
  };
}

export interface InvestmentAchievement {
  key: string;
  name: string;
  description: string;
  xp: number;
  icon: string;
  unlocked: boolean;
  unlocked_at: string | null;
  progress: number | null;
}

export const INVESTMENT_ASSET_LABELS: Record<InvestmentAssetType, string> = {
  pasar_uang: 'Pasar Uang',
  sbn: 'SBN',
  emas: 'Emas',
  idx30: 'IDX30',
  usdt: 'USDT/USDC',
};

export const INVESTMENT_ASSET_COLORS: Record<InvestmentAssetType, string> = {
  pasar_uang: 'bg-blue-500',
  sbn: 'bg-emerald-500',
  emas: 'bg-yellow-500',
  idx30: 'bg-red-500',
  usdt: 'bg-purple-500',
};

export const INCOME_TIER_CONFIG: Record<IncomeTier, { label: string; emoji: string; buffer_pct: number; invest_pct: number; reward_pct: number }> = {
  survival: { label: 'Survival', emoji: '🔴', buffer_pct: 0, invest_pct: 0, reward_pct: 0 },
  stable: { label: 'Stable', emoji: '🟡', buffer_pct: 50, invest_pct: 20, reward_pct: 30 },
  growth: { label: 'Growth', emoji: '🟢', buffer_pct: 50, invest_pct: 35, reward_pct: 15 },
  buffer_maxed: { label: 'Buffer Maxed', emoji: '🔵', buffer_pct: 0, invest_pct: 70, reward_pct: 30 },
};
