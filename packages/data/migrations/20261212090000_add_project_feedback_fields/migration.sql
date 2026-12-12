-- Outside feedback per client or project, and closing a project
ALTER TABLE "Group" ADD COLUMN "allowExternalFeedback" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Group" ADD COLUMN "closedAt" TIMESTAMP(3);

-- The recipient's clients and projects, frozen on each prop
ALTER TABLE "Feedback" ADD COLUMN "recipientProjects" TEXT[] DEFAULT ARRAY[]::TEXT[];
