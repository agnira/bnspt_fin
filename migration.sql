
-- Add fixed_id to transactions
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS fixed_id UUID REFERENCES fixed_transactions(id) ON DELETE SET NULL;

-- Add profile_name to fixed_transactions
ALTER TABLE fixed_transactions ADD COLUMN IF NOT EXISTS profile_name TEXT NOT NULL DEFAULT 'Business';

-- Add profile_name to transactions
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS profile_name TEXT NOT NULL DEFAULT 'Business';

-- Move existing data to Business profile
UPDATE transactions SET profile_name = 'Business' WHERE profile_name = 'Personal';
UPDATE fixed_transactions SET profile_name = 'Business' WHERE profile_name = 'Personal';

-- Enable RLS and allow all operations (matches transactions table behavior)
ALTER TABLE fixed_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all on fixed_transactions" ON fixed_transactions;
CREATE POLICY "Allow all on fixed_transactions"
  ON fixed_transactions
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Gamification tables
CREATE TABLE IF NOT EXISTS gamification_state (
  id TEXT PRIMARY KEY DEFAULT 'main',
  level INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL DEFAULT 'Newbie',
  total_xp INTEGER NOT NULL DEFAULT 0,
  current_streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  last_month_result TEXT,
  last_evaluated_month TEXT,
  profile_name TEXT NOT NULL DEFAULT 'Business',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE gamification_state ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all on gamification_state" ON gamification_state;
CREATE POLICY "Allow all on gamification_state"
  ON gamification_state FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS xp_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL,
  month TEXT NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  profile_name TEXT NOT NULL DEFAULT 'Business',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE xp_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all on xp_log" ON xp_log;
CREATE POLICY "Allow all on xp_log"
  ON xp_log FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS reward_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL,
  month TEXT NOT NULL,
  tier TEXT,
  reward_type TEXT NOT NULL,
  reward_label TEXT NOT NULL DEFAULT '',
  nominal NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'IDR',
  status TEXT NOT NULL DEFAULT 'available',
  claimed_at TIMESTAMPTZ,
  profile_name TEXT NOT NULL DEFAULT 'Business'
);

ALTER TABLE reward_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all on reward_log" ON reward_log;
CREATE POLICY "Allow all on reward_log"
  ON reward_log FOR ALL USING (true) WITH CHECK (true);

-- Investment tables
CREATE TABLE IF NOT EXISTS investment_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_name TEXT NOT NULL DEFAULT 'Business',
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  platform TEXT,
  currency TEXT DEFAULT 'IDR',
  target_allocation_pct NUMERIC(5,2),
  is_buffer BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE investment_accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all on investment_accounts" ON investment_accounts;
CREATE POLICY "Allow all on investment_accounts"
  ON investment_accounts FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS investment_contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_name TEXT NOT NULL DEFAULT 'Business',
  account_id UUID NOT NULL,
  transaction_date DATE NOT NULL,
  amount NUMERIC(15,2) NOT NULL,
  currency TEXT DEFAULT 'IDR',
  rate_idr NUMERIC(12,2),
  amount_idr NUMERIC(15,2) NOT NULL,
  income_that_month NUMERIC(15,2),
  tier_at_contribution TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE investment_contributions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all on investment_contributions" ON investment_contributions;
CREATE POLICY "Allow all on investment_contributions"
  ON investment_contributions FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS portfolio_valuations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_name TEXT NOT NULL DEFAULT 'Business',
  account_id UUID NOT NULL,
  valuation_date DATE NOT NULL,
  total_value NUMERIC(15,2) NOT NULL,
  cost_basis NUMERIC(15,2),
  currency TEXT DEFAULT 'IDR',
  rate_idr NUMERIC(12,2),
  value_idr NUMERIC(15,2) NOT NULL,
  source TEXT DEFAULT 'manual',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE portfolio_valuations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all on portfolio_valuations" ON portfolio_valuations;
CREATE POLICY "Allow all on portfolio_valuations"
  ON portfolio_valuations FOR ALL USING (true) WITH CHECK (true);
