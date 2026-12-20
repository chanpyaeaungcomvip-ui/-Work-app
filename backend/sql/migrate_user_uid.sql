CREATE SEQUENCE IF NOT EXISTS users_uid_seq START WITH 10011;

ALTER TABLE users ADD COLUMN IF NOT EXISTS uid INTEGER;

WITH numbered AS (
  SELECT id, 10010 + ROW_NUMBER() OVER (ORDER BY id ASC) AS new_uid
  FROM users
  WHERE uid IS NULL
)
UPDATE users u
SET uid = n.new_uid
FROM numbered n
WHERE u.id = n.id;

SELECT setval(
  'users_uid_seq',
  GREATEST(10010, COALESCE((SELECT MAX(uid) FROM users), 10010))
);

ALTER TABLE users ALTER COLUMN uid SET DEFAULT nextval('users_uid_seq');

UPDATE users SET uid = nextval('users_uid_seq') WHERE uid IS NULL;

ALTER TABLE users ALTER COLUMN uid SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_uid_unique ON users (uid);
