-- How long a conversation step counts toward a later step. Nullable, no
-- backfill: steps recorded before this change have no date and stay current.

-- AlterTable
ALTER TABLE "ConversationStep" ADD COLUMN     "currentUntil" TIMESTAMP(3);
