-- Whether the giver's form said, before they submitted, that the org's admins
-- can read this prop. Only such props are listed on the admin Feedback page.
-- Existing props stay false: they were written before that notice existed.
ALTER TABLE "Feedback" ADD COLUMN "adminReadShownSnapshot" BOOLEAN NOT NULL DEFAULT false;
