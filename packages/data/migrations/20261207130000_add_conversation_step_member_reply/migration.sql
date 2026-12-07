-- The subject's reply to a conversation step and the date they marked it as
-- read. Nullable, no backfill: null means no reply or not read yet.

-- AlterTable
ALTER TABLE "ConversationStep" ADD COLUMN     "memberReadAt" TIMESTAMP(3),
ADD COLUMN     "memberRepliedAt" TIMESTAMP(3),
ADD COLUMN     "memberReply" TEXT;
