-- Until 2026-12-07 a prop stored the organization and group name only when the
-- caller passed them, and no caller did, so older props read the live name.
-- Freeze the current names on those rows: a later rename, or the removal of the
-- org or group, must not blank or rewrite what an old prop says. The name is
-- the one in force today; an earlier rename cannot be recovered.

UPDATE "Feedback" f
SET "organizationNameSnapshot" = o."name"
FROM "Organization" o
WHERE f."organizationId" = o."id"
  AND f."organizationNameSnapshot" IS NULL;

UPDATE "Feedback" f
SET "groupNameSnapshot" = g."name"
FROM "Group" g
WHERE f."groupId" = g."id"
  AND f."groupNameSnapshot" IS NULL;
