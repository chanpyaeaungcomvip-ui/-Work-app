ALTER TABLE users ADD COLUMN IF NOT EXISTS staff_permissions JSONB;

UPDATE users
SET staff_permissions = '["overview","analytics","users.view","users.create","users.edit","users.gift","users.balance","users.password","users.tasks","users.level","users.bank","deposits.view","deposits.review","withdrawals.view","withdrawals.review","chat"]'::jsonb
WHERE role = 'staff'
  AND staff_permissions IS NULL;
