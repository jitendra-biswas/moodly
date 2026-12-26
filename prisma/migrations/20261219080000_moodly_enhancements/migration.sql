-- AlterTable users: add email verification timestamp
ALTER TABLE "users" ADD COLUMN "email_verified_at" TIMESTAMPTZ(6);

-- AlterTable profiles: add gentle reminder preferences
ALTER TABLE "profiles"
  ADD COLUMN "reminder_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "reminder_time" TEXT NOT NULL DEFAULT '20:00',
  ADD COLUMN "reminder_channel" TEXT NOT NULL DEFAULT 'push';

-- AlterTable mood_entries: allow multiple check-ins per day with optional label
DROP INDEX IF EXISTS "mood_entries_one_per_day";
ALTER TABLE "mood_entries" ADD COLUMN "label" TEXT NOT NULL DEFAULT '';
CREATE INDEX "mood_entries_user_created_idx" ON "mood_entries"("user_id", "created_at" DESC);

-- AlterTable journal_entries: add tags and pinned favorite support
ALTER TABLE "journal_entries"
  ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "is_pinned" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable auth_tokens: email verification and password reset tokens
CREATE TABLE "auth_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "consumed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "auth_tokens_hash_key" ON "auth_tokens"("token_hash");
CREATE INDEX "auth_tokens_user_type_idx" ON "auth_tokens"("user_id", "type");

ALTER TABLE "auth_tokens"
  ADD CONSTRAINT "auth_tokens_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
