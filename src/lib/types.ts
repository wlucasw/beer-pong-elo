export type Player = {
	id: number;
	name: string;
	elo: number;
};

export type MatchupRow = {
	name: string;
	games: number;
	wins: number;
	losses: number;
	shotsHit: number;
	shotsTotal: number;
	theirShotsHit: number;
	theirShotsTotal: number;
	theirGlobalAccuracyPct: number;
	theirWinPercentVsUs: number;
	theirGlobalWinPercent: number;
};

export type MatchupApiRow = MatchupRow & { id: number };

export type MatchupResponse = {
	byOpponents: MatchupApiRow[];
	byPartners: MatchupApiRow[];
};

export type EloMatchPoint = {
	createdAt: string;
	eloVariation: number | null;
};

export type SeriesPoint = { date: Date; elo: number };

export type PlayerLite = { name: string; elo: number };

export type TeamEntry = { player: PlayerLite };

export type ShotStat = { playerName: string; hits: number; total: number };

export type MatchLite = {
	id: number;
	createdAt: string;
	teamAmineSide: TeamEntry[];
	teamRobinSide: TeamEntry[];
	winnerA: boolean;
	winnerB: boolean;
	/** Set for a game of a series; null for a single match. */
	seriesId: number | null;
	shotStats: ShotStat[];
};

export type MatchTeamEntry = {
	matchId: number;
	playerId: number;
	player: Player;
};

export type MatchFull = {
	id: number;
	createdAt: string;
	winnerA: boolean;
	winnerB: boolean;
	status: string;
	eloVariationTeamA: number | null;
	eloVariationTeamB: number | null;
	numberOfShotByMatch: number;
	teamAmineSide: MatchTeamEntry[];
	teamRobinSide: MatchTeamEntry[];
	/** Set for a game of a series; null for a single match. */
	seriesId: number | null;
	gameNumber: number | null;
	/** Stored for matches ended since the series feature; null before. */
	teamARemainingCups: number | null;
	teamBRemainingCups: number | null;
	/**
	 * Series context of this game: set (or null) by `GET /api/match/:id` only;
	 * list endpoints leave it out.
	 */
	series?: MatchSeriesInfo | null;
};

// ---- Best-of series (docs/features/best-of-series.md §4.2) ----

export type SeriesStatus = 'ONGOING' | 'FINISHED';
export type SeriesTeam = 1 | 2;

/** Series seen from one of its games: the score is given by this game's sides. */
export type MatchSeriesInfo = {
	id: number;
	bestOf: number;
	gameNumber: number;
	status: SeriesStatus;
	/** Series score, with the team on side A in this game on the left. */
	score: { sideA: number; sideB: number };
};

export type SeriesSummary = {
	id: number;
	bestOf: number;
	status: SeriesStatus;
	createdAt: string;
	endedAt: string | null;
	winnerTeam: SeriesTeam | null;
	forfeit: boolean;
	forfeitedBy: SeriesTeam | null;
	team1: Player[];
	team2: Player[];
	score: { team1: number; team2: number };
	eloVariationTeam1: number | null;
	eloVariationTeam2: number | null;
	/** The game in progress, if any. */
	currentGameId: number | null;
};

export type SeriesGame = {
	id: number;
	gameNumber: number;
	status: string; // ONGOING | FINISHED | ABANDONED
	createdAt: string;
	numberOfShotByMatch: number;
	winnerA: boolean;
	winnerB: boolean;
	teamARemainingCups: number | null;
	teamBRemainingCups: number | null;
	/** Team playing on side A (« Amine side ») in this game. */
	teamOnA: SeriesTeam;
};

export type SeriesFull = SeriesSummary & { games: SeriesGame[] };

/** A shot of a series game (`GET /api/series/:id/shots`). */
export type SeriesShot = ShotRecap & { matchId: number; gameNumber: number };

export type Shot = {
	player: string;
	hit: boolean;
	cup: number | null;
	bounceCup?: number | null;
	sequence: number;
	round: number;
	team?: string;
	isCounter: boolean;
};

export type ShotRecap = {
	playerId: number;
	player: string | null;
	cup: number | null;
	bounceCup: number | null;
	hit: boolean;
	team: string;
	round: number;
	sequence: number;
	isCounter: boolean;
};

export type ShotPost = {
	matchId: number;
	playerId: number;
	hit: boolean;
	cup: number | null;
	team: string;
	sequence: number;
	round: number;
	isCounter: boolean;
};

export type RecentMatch = {
	id: number;
	createdAt: string;
	opponents: Player[];
	won: boolean;
	eloVariation: number | null;
};

/** A finished single match in a player's history. */
export type RecentMatchEntry = RecentMatch & { kind: 'match' };

/** A finished series in a player's history: one entry for all its games. */
export type RecentSeriesEntry = {
	kind: 'series';
	id: number;
	endedAt: string;
	bestOf: number;
	/** Games won by the player's team, and by the other team. */
	score: { own: number; opponent: number };
	forfeit: boolean;
	opponents: Player[];
	won: boolean;
	eloVariation: number | null;
};

/**
 * Entry of `PlayerDetail.recentMatches` once series exist.
 * The endpoint switches to it in series phase 2.
 */
export type RecentEntry = RecentMatchEntry | RecentSeriesEntry;

export type PlayerDetail = Player & {
	matchesPlayed: number;
	wins: number;
	losses: number;
	winPercent: number;
	accuracy: number;
	recentMatches: RecentEntry[];
};

export type PlayerStats = {
	matchesPlayed: number;
	wins: number;
	losses: number;
	winPercent: number;
	accuracy: number;
	bounceShots: number;
	opponentsAccuracyDiff: number;
	counterAccuracy: number;
};

export type PlayerWithStats = Player & {
	matchesPlayed: number;
	wins: number;
	losses: number;
	winPercent: number;
	accuracy: number;
	bounceShotsPerGame: number;
	opponentsAccuracyDiff: number;
	counterAccuracy: number;
	recentMatches: RecentEntry[];
};

export type PlayerLeaderboard = Player & {
	matchesPlayed: number;
	winPercent: number;
	accuracy: number;
};

export type CupAccuracyPoint = {
	cupsRemaining: number;
	hits: number;
	total: number;
	accuracy: number;
};

export type HallOfFameCardEntry = {
	rank: number;
	label: string;
	subLabel?: string;
	value: string;
	onClick?: () => void;
};

export type HallOfFameMatchEntry = {
	rank: number;
	matchId: number;
	value: number;
	createdAt: string;
	teamA: string[];
	teamB: string[];
	winnerA: boolean;
};

export type HallOfFamePlayerEntry = {
	rank: number;
	playerId: number;
	playerName: string;
	value: number;
};

export type HallOfFamePlayerMatchEntry = {
	rank: number;
	playerId: number;
	playerName: string;
	matchId: number;
	createdAt: string;
	value: number;
};

export type HallOfFameDuoEntry = {
	rank: number;
	player1Id: number;
	player1Name: string;
	player2Id: number;
	player2Name: string;
	games: number;
	valuePct: number; // delta in percentage points (already * 100)
};

export type HallOfFameOpponentEntry = {
	rank: number;
	playerId: number;
	playerName: string;
	opponentId: number;
	opponentName: string;
	games: number;
	valuePct: number;
};

export type HallOfFameData = {
	longestGames: HallOfFameMatchEntry[];
	shortestGames: HallOfFameMatchEntry[];
	mostBouncesPerGame: HallOfFamePlayerEntry[];
	mostCountersInGame: HallOfFameMatchEntry[];
	mostCountersScoredInGame: HallOfFamePlayerMatchEntry[];
	biggestEloSwings: HallOfFameMatchEntry[];
	bestCounterAccuracy: HallOfFamePlayerEntry[];
	bestSingleGameAccuracy: HallOfFamePlayerMatchEntry[];
	bestDuoWinRate: HallOfFameDuoEntry[];
	worstDuoWinRate: HallOfFameDuoEntry[];
	bestDuoAccuracy: HallOfFameDuoEntry[];
	worstDuoAccuracy: HallOfFameDuoEntry[];
	bestOpponentWinRate: HallOfFameOpponentEntry[];
	worstOpponentWinRate: HallOfFameOpponentEntry[];
	bestOpponentAccuracy: HallOfFameOpponentEntry[];
	worstOpponentAccuracy: HallOfFameOpponentEntry[];
} & HallOfFameReplayData;

/** The single match or the series a record comes from: see `entryHref`. */
export type RecordSource = Pick<RecentEntry, 'kind' | 'id'>;

export type EloRecord = { elo: number; date: string; source: RecordSource };
/** Consecutive wins or losses. `ongoing`: the player's latest match is part of it. */
export type StreakRecord = { length: number; from: string; to: string; ongoing: boolean };

type HallOfFamePlayerRow = { rank: number; playerId: number; playerName: string };
export type HallOfFameEloEntry = HallOfFamePlayerRow & EloRecord;
export type HallOfFameStreakEntry = HallOfFamePlayerRow & StreakRecord;
export type HallOfFameEveningEntry = HallOfFamePlayerRow & {
	/** Day the evening starts, `YYYY-MM-DD`. */
	evening: string;
	variation: number;
	matches: number;
};

/** Hall of Fame lists that need every match replayed in order. */
export type HallOfFameReplayData = {
	highestElo: HallOfFameEloEntry[];
	lowestElo: HallOfFameEloEntry[];
	longestWinStreaks: HallOfFameStreakEntry[];
	longestLosingStreaks: HallOfFameStreakEntry[];
	bestEvenings: HallOfFameEveningEntry[];
	worstEvenings: HallOfFameEveningEntry[];
	/** `value`: win chance of the winners before the match, 0–100. */
	biggestUpsets: HallOfFameMatchEntry[];
	/** `value`: most cups the winners were behind. */
	biggestComebacks: HallOfFameMatchEntry[];
	/** `value`: shots in a row. */
	mostHitsInARow: HallOfFamePlayerMatchEntry[];
	mostMissesInARow: HallOfFamePlayerMatchEntry[];
};

/** A record set in one match: shots in a row, or cups behind for a comeback. */
export type SingleMatchRecord = { matchId: number; date: string; value: number };

/** `GET /api/player/:id/records`. Null when the player has no such record. */
export type PlayerRecordsData = {
	highestElo: EloRecord | null;
	lowestElo: EloRecord | null;
	longestWinStreak: StreakRecord | null;
	longestLosingStreak: StreakRecord | null;
	mostHitsInARow: SingleMatchRecord | null;
	mostMissesInARow: SingleMatchRecord | null;
	biggestComeback: SingleMatchRecord | null;
};
