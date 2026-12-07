-- What a conversation is about, picked when it is opened. Nullable, no
-- backfill: conversations opened before triage keep no kind.

-- CreateEnum
CREATE TYPE "ConversationKind" AS ENUM ('PERFORMANCE', 'CONDUCT');

-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "kind" "ConversationKind";
