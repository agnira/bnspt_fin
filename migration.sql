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
