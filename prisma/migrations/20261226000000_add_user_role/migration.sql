-- AlterTable users: add role for /admin access control
ALTER TABLE "users" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'user';
