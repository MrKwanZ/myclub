-- Shirt numbers are unique per club. Keep the newest player when older imports created duplicates.
DELETE FROM "Player"
WHERE "id" IN (
  SELECT "id" FROM (
    SELECT
      "id",
      ROW_NUMBER() OVER (
        PARTITION BY "clubId", "shirtNumber"
        ORDER BY "createdAt" DESC, "id" DESC
      ) AS rn
    FROM "Player"
    WHERE "shirtNumber" IS NOT NULL
  ) ranked
  WHERE rn > 1
);

-- PostgreSQL treats NULL shirt numbers as distinct, so players without a number can still share a club.
CREATE UNIQUE INDEX "Player_clubId_shirtNumber_key" ON "Player"("clubId", "shirtNumber");
