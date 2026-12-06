-- How the giver knows the recipient's work. Nullable, no backfill: existing
-- feedback keeps no relationship, and anonymous feedback never gets one.

-- CreateEnum
CREATE TYPE "GiverRelationship" AS ENUM ('CLIENT', 'PEER', 'MANAGER', 'REPORT', 'CROSS_TEAM', 'OTHER');

-- AlterTable
ALTER TABLE "Feedback" ADD COLUMN "relationship" "GiverRelationship";
