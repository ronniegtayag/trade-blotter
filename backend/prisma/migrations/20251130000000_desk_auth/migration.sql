-- CreateEnum
CREATE TYPE "DeskRole" AS ENUM ('TRADER', 'RISK_COMPLIANCE', 'ADMIN');

-- AlterTable
ALTER TABLE "trade_audit_logs" ADD COLUMN "performed_by" VARCHAR(64);

-- CreateTable
CREATE TABLE "desk_users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "trader_code" VARCHAR(64) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "DeskRole" NOT NULL DEFAULT 'TRADER',
    "allowed_books" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "desk_users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "desk_users_email_key" ON "desk_users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "desk_users_trader_code_key" ON "desk_users"("trader_code");