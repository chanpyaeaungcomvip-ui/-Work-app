-- Levels 1–5 by deposit amount ranges (admin-editable)
ALTER TABLE levels ADD COLUMN IF NOT EXISTS min_deposit_amount NUMERIC(14,2) NOT NULL DEFAULT 0;
ALTER TABLE levels ADD COLUMN IF NOT EXISTS max_deposit_amount NUMERIC(14,2);
ALTER TABLE levels ADD COLUMN IF NOT EXISTS benefits_text TEXT;
ALTER TABLE levels ADD COLUMN IF NOT EXISTS daily_task_limit INTEGER NOT NULL DEFAULT 30;

ALTER TABLE users ADD COLUMN IF NOT EXISTS level_upgraded_on DATE;

-- Soft-retire old bronze/silver/gold/platinum names by replacing with L1–L5
UPDATE levels SET is_active = FALSE
WHERE code IN ('bronze', 'silver', 'gold', 'platinum')
  AND code NOT IN ('level_1', 'level_2', 'level_3', 'level_4', 'level_5');

INSERT INTO levels (
  code, name, commission_rate, min_completed_tasks, min_total_commission,
  min_deposit_amount, max_deposit_amount, sort_order, description, benefits_text, daily_task_limit, is_active
)
VALUES
  (
    'level_1', 'Basic Level (L1)', 0.0100, 0, 0,
    0, 99.99, 1,
    'Starting level',
    'နေ့စဉ် Order Task ၃၀ ကြိမ် · Level နှုန်းအလိုက် ကော်မရှင် · Level တက်သည့်နေ့တွင် ၃၀×၂ = ၆၀ ကြိမ် လုပ်ခွင့်',
    30, TRUE
  ),
  (
    'level_2', 'Level 2', 0.0150, 0, 0,
    100, 499.99, 2,
    'Deposit range Level 2',
    'နေ့စဉ် Order Task ၃၀ ကြိမ် · ကော်မရှင် 1.5% · Level တက်သည့်နေ့တွင် ၃၀×၂ = ၆၀ ကြိမ်',
    30, TRUE
  ),
  (
    'level_3', 'Level 3', 0.0200, 0, 0,
    500, 999.99, 3,
    'Deposit range Level 3',
    'နေ့စဉ် Order Task ၃၀ ကြိမ် · ကော်မရှင် 2.0% · Level တက်သည့်နေ့တွင် ၃၀×၂ = ၆၀ ကြိမ်',
    30, TRUE
  ),
  (
    'level_4', 'Level 4', 0.0250, 0, 0,
    1000, 4999.99, 4,
    'Deposit range Level 4',
    'နေ့စဉ် Order Task ၃၀ ကြိမ် · ကော်မရှင် 2.5% · Level တက်သည့်နေ့တွင် ၃၀×၂ = ၆၀ ကြိမ်',
    30, TRUE
  ),
  (
    'level_5', 'Level 5', 0.0300, 0, 0,
    5000, NULL, 5,
    'Deposit range Level 5 (top)',
    'နေ့စဉ် Order Task ၃၀ ကြိမ် · ကော်မရှင် 3.0% · Level တက်သည့်နေ့တွင် ၃၀×၂ = ၆၀ ကြိမ်',
    30, TRUE
  )
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  commission_rate = EXCLUDED.commission_rate,
  min_deposit_amount = EXCLUDED.min_deposit_amount,
  max_deposit_amount = EXCLUDED.max_deposit_amount,
  sort_order = EXCLUDED.sort_order,
  description = EXCLUDED.description,
  benefits_text = COALESCE(levels.benefits_text, EXCLUDED.benefits_text),
  daily_task_limit = EXCLUDED.daily_task_limit,
  is_active = TRUE;

-- Move customers still on old levels onto Basic (level_1)
UPDATE users u
SET level_id = (SELECT id FROM levels WHERE code = 'level_1')
WHERE role = 'customer'
  AND (
    level_id IS NULL
    OR level_id IN (SELECT id FROM levels WHERE code IN ('bronze', 'silver', 'gold', 'platinum'))
  );
