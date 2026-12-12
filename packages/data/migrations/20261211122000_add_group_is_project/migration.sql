-- Client or project work rather than an internal team
ALTER TABLE "Group" ADD COLUMN "isProject" BOOLEAN NOT NULL DEFAULT false;
