-- Giver provenance frozen on each prop at the moment of giving. Additive, no
-- backfill: props given before this keep the giver columns empty.

-- AlterTable
ALTER TABLE "Feedback" ADD COLUMN     "submitterDomainSnapshot" TEXT,
ADD COLUMN     "submitterNameSnapshot" TEXT,
ADD COLUMN     "submitterVerified" BOOLEAN NOT NULL DEFAULT false;
