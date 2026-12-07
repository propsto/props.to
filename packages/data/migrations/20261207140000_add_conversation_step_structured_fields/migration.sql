-- Structured fields for a conversation step, next to the free-text shared
-- note, and the written standard a conversation is about. Nullable, no
-- backfill: steps recorded before this change keep only their free text.

-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "standard" TEXT;

-- AlterTable
ALTER TABLE "ConversationStep" ADD COLUMN     "discussedLive" BOOLEAN,
ADD COLUMN     "expectedChange" TEXT,
ADD COLUMN     "occurredOn" TIMESTAMP(3),
ADD COLUMN     "supportOffered" TEXT;
