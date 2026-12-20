-- Admin Settings: avatar, referral commissions, platform timer, task targets, daily bonus

ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE levels ADD COLUMN IF NOT EXISTS target_amount NUMERIC(14,2) NOT NULL DEFAULT 10;

UPDATE levels SET target_amount = 10, daily_task_limit = 30, name = 'Basic Level'
WHERE code = 'level_1';
UPDATE levels SET target_amount = 201, daily_task_limit = 30, name = 'VIP1'
WHERE code = 'level_2';
UPDATE levels SET target_amount = 501, daily_task_limit = 30, name = 'VIP2'
WHERE code = 'level_3';
UPDATE levels SET target_amount = 1001, daily_task_limit = 30, name = 'VIP3'
WHERE code = 'level_4';
UPDATE levels SET target_amount = 3001, daily_task_limit = 30, name = 'VIP4'
WHERE code = 'level_5';

INSERT INTO levels (
  code, name, commission_rate, min_completed_tasks, min_total_commission,
  min_deposit_amount, max_deposit_amount, sort_order, description, benefits_text,
  daily_task_limit, target_amount, is_active
)
VALUES (
  'level_6', 'VIP5', 0.0350, 0, 0,
  20000, NULL, 6,
  'VIP5 top tier',
  'နေ့စဉ် Order Task · VIP5 ကော်မရှင်',
  30, 5000, TRUE
)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  target_amount = EXCLUDED.target_amount,
  daily_task_limit = EXCLUDED.daily_task_limit,
  is_active = TRUE,
  sort_order = EXCLUDED.sort_order;

-- Cap VIP4 max deposit so VIP5 can sit above
UPDATE levels SET max_deposit_amount = 19999.99 WHERE code = 'level_5' AND (max_deposit_amount IS NULL OR max_deposit_amount > 19999.99);

CREATE TABLE IF NOT EXISTS platform_settings (
  key VARCHAR(80) PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_by INTEGER REFERENCES users(id)
);

INSERT INTO platform_settings (key, value) VALUES
  ('admin_avatar', '{"url":null}'::jsonb),
  ('commissions', '{"team_commission_pct":3,"register_bonus":0}'::jsonb),
  ('platform_timer', '{"enabled":false,"open_time":"11:00","close_time":"23:00"}'::jsonb),
  ('daily_bonus', '{
    "mission_days":5,
    "mission_reward":50,
    "streaks":[{"days":5,"reward":3},{"days":15,"reward":30},{"days":30,"reward":50}],
    "tasks_title":"Complete Daily Tasks To Earn Extra Commissions",
    "footer_text":"©Sign. All Rights Reserved."
  }'::jsonb)
ON CONFLICT (key) DO NOTHING;
