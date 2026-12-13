-- Matches ended before the "status" column existed (20250830164556_add_match_status)
-- kept the default 'ONGOING'. "Finished" now means status = 'FINISHED' everywhere,
-- so align those rows with their recorded winner.
UPDATE "Match"
SET "status" = 'FINISHED'
WHERE "status" = 'ONGOING' AND ("winnerA" = true OR "winnerB" = true);
