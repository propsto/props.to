-- Whether entity feedback came from a member of the entity's organization.
-- Additive, no backfill: existing rows stay NULL ("Source not recorded").

-- CreateEnum
CREATE TYPE "FeedbackSource" AS ENUM ('INTERNAL', 'EXTERNAL');

-- AlterTable
ALTER TABLE "Feedback" ADD COLUMN     "source" "FeedbackSource";
