-- The org's state and reply on feedback about one of its entities, shown to
-- the giver. Additive, no backfill: a NULL ownerState reads as "Received".

-- CreateEnum
CREATE TYPE "EntityFeedbackState" AS ENUM ('RECEIVED', 'CONSIDERING', 'DONE', 'WONT_DO');

-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'ENTITY_FEEDBACK_ANSWERED';

-- AlterTable
ALTER TABLE "Feedback" ADD COLUMN     "ownerRepliedAt" TIMESTAMP(3),
ADD COLUMN     "ownerRepliedById" TEXT,
ADD COLUMN     "ownerReply" VARCHAR(2000),
ADD COLUMN     "ownerState" "EntityFeedbackState";

-- AddForeignKey
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_ownerRepliedById_fkey" FOREIGN KEY ("ownerRepliedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
