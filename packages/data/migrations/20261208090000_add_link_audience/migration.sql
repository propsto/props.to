-- Audience ring of an entity feedback link. TEAM and COMPANY links take
-- feedback only from signed-in members of the organization.
-- Additive, no backfill: existing links stay NULL, which reads as PUBLIC.

-- CreateEnum
CREATE TYPE "LinkAudience" AS ENUM ('TEAM', 'COMPANY', 'INVITED', 'PUBLIC');

-- AlterTable
ALTER TABLE "FeedbackLink" ADD COLUMN     "audience" "LinkAudience";
