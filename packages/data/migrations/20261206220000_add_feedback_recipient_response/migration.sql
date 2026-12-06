-- The recipient's one-tap answer to a prop (thanks, tell me more, acting on
-- it). Nullable, no backfill: existing feedback has no response.

-- CreateEnum
CREATE TYPE "RecipientResponse" AS ENUM ('THANKS', 'TELL_ME_MORE', 'ACTING_ON_IT');

-- AlterTable
ALTER TABLE "Feedback" ADD COLUMN "recipientResponse" "RecipientResponse",
ADD COLUMN "recipientRespondedAt" TIMESTAMP(3);
