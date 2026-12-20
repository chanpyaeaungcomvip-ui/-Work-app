ALTER TABLE users ADD COLUMN IF NOT EXISTS is_developer BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE users
SET is_developer = TRUE
WHERE LOWER(COALESCE(email, '')) = 'developer@taskshop.com'
   OR LOWER(COALESCE(username, '')) = 'developer';
