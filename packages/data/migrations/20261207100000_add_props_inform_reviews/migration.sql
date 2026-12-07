-- An organization's declaration of whether props may inform performance
-- reviews, and the declaration in force when each prop was written.
-- Nullable, no backfill: null means not declared.

-- AlterTable
ALTER TABLE "OrganizationFeedbackSettings" ADD COLUMN "propsInformReviews" BOOLEAN;

-- AlterTable
ALTER TABLE "Feedback" ADD COLUMN "informsReviewsSnapshot" BOOLEAN;
