-- +goose Up
-- Sign in with Google: accounts may have no password, record how they were
-- created, and remember the Google account (its stable "sub" ID) they are linked to.
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ADD COLUMN provider VARCHAR(10) NOT NULL DEFAULT 'email'
    CHECK (provider IN ('email', 'google'));
ALTER TABLE users ADD COLUMN google_sub VARCHAR(255);
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_google_sub ON users(google_sub) WHERE google_sub IS NOT NULL;

-- +goose Down
-- Google-only accounts have no password and cannot exist under the old schema.
DELETE FROM users WHERE password_hash IS NULL;
DROP INDEX IF EXISTS uq_users_google_sub;
ALTER TABLE users DROP COLUMN IF EXISTS google_sub;
ALTER TABLE users DROP COLUMN IF EXISTS provider;
ALTER TABLE users ALTER COLUMN password_hash SET NOT NULL;
