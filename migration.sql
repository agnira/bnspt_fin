-- Run this in your Supabase SQL Editor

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
