-- Whether the link a prop came through was PRIVATE, frozen on the prop so the
-- answer outlives the link (deleting a link sets Feedback.linkId to NULL)
ALTER TABLE "Feedback" ADD COLUMN "linkPrivateSnapshot" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Feedback" f SET "linkPrivateSnapshot" = true
FROM "FeedbackLink" l
WHERE f."linkId" = l."id" AND l."visibility" = 'PRIVATE';

-- Anonymous props whose link is already gone: unknown, so they stay out of
-- the admin's list as they did before this column
UPDATE "Feedback" SET "linkPrivateSnapshot" = true
WHERE "linkId" IS NULL AND "visibility" = 'ANONYMOUS';
