-- An org may let the leads of a client or project read feedback to its people,
-- under the same rules as the admin Feedback page. Off unless an admin turns it on.
ALTER TABLE "OrganizationFeedbackSettings" ADD COLUMN "leadsReadProjectFeedback" BOOLEAN NOT NULL DEFAULT false;

-- Whether the giver's form said, before they submitted, that those leads can
-- read this prop. Only such props are listed for a lead. Existing props stay
-- false: they were written before that notice existed.
ALTER TABLE "Feedback" ADD COLUMN "leadReadShownSnapshot" BOOLEAN NOT NULL DEFAULT false;

-- The recipient's clients and projects by group id, beside the names already
-- kept. A lead's read is scoped by id, so two projects that share a name, or a
-- renamed one, never open each other's feedback. Existing props stay empty:
-- none of them is listed for a lead anyway.
ALTER TABLE "Feedback" ADD COLUMN "recipientProjectIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
