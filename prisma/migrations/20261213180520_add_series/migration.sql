-- AlterTable
ALTER TABLE "public"."Match" ADD COLUMN     "gameNumber" INTEGER,
ADD COLUMN     "seriesId" INTEGER,
ADD COLUMN     "teamARemainingCups" INTEGER,
ADD COLUMN     "teamBRemainingCups" INTEGER;

-- CreateTable
CREATE TABLE "public"."Series" (
    "id" SERIAL NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "bestOf" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ONGOING',
    "winnerTeam" INTEGER,
    "forfeit" BOOLEAN NOT NULL DEFAULT false,
    "forfeitedBy" INTEGER,
    "eloVariationTeam1" INTEGER,
    "eloVariationTeam2" INTEGER,

    CONSTRAINT "Series_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."SeriesPlayer" (
    "seriesId" INTEGER NOT NULL,
    "playerId" INTEGER NOT NULL,
    "team" INTEGER NOT NULL,

    CONSTRAINT "SeriesPlayer_pkey" PRIMARY KEY ("seriesId","playerId")
);

-- AddForeignKey
ALTER TABLE "public"."Match" ADD CONSTRAINT "Match_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "public"."Series"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."SeriesPlayer" ADD CONSTRAINT "SeriesPlayer_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "public"."Series"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."SeriesPlayer" ADD CONSTRAINT "SeriesPlayer_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "public"."Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
