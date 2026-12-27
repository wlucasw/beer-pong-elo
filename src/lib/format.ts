// Number and date formatting for the UI (style guide §5). Everything shown to users
// goes through these helpers so values are consistent and never print NaN / Infinity.

/** Shown when a value is missing or can't be computed. */
export const EMPTY = '—';

/** Narrow no-break space, used before % and units. */
const NNBSP = ' ';
/** True minus sign. */
const MINUS = '−';

function isNumber(value: number | null | undefined): value is number {
	return typeof value === 'number' && Number.isFinite(value);
}

function decimal(digits: number) {
	return new Intl.NumberFormat('fr-FR', {
		minimumFractionDigits: digits,
		maximumFractionDigits: digits
	});
}

const integerFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

/** `30,1 %`. Value is already 0–100. */
export function formatPercent(value: number | null | undefined, digits = 1): string {
	if (!isNumber(value)) return EMPTY;
	return `${decimal(digits).format(value)}${NNBSP}%`;
}

/** `51 %`, for winrates in tight cells. Value is already 0–100. */
export function formatPercentInt(value: number | null | undefined): string {
	return formatPercent(value, 0);
}

/** `1 167`. */
export function formatElo(value: number | null | undefined): string {
	if (!isNumber(value)) return EMPTY;
	return integerFormat.format(Math.round(value));
}

/** `+35`, `−49`, `0`. */
export function formatSigned(value: number | null | undefined, digits = 0): string {
	if (!isNumber(value)) return EMPTY;
	const abs = decimal(digits).format(Math.abs(value));
	if (value > 0) return `+${abs}`;
	if (value < 0) return `${MINUS}${abs}`;
	return abs;
}

/** `+3,2 pts`, for percentage-point differences. */
export function formatDeltaPts(value: number | null | undefined, digits = 1): string {
	if (!isNumber(value)) return EMPTY;
	return `${formatSigned(value, digits)}${NNBSP}pts`;
}

/** `74–72`. */
export function formatRecord(wins: number, losses: number): string {
	return `${wins}–${losses}`;
}

/** `0,43`. */
export function formatDecimal(value: number | null | undefined, digits = 2): string {
	return isNumber(value) ? decimal(digits).format(value) : EMPTY;
}

/** `0,43 / partie`. */
export function formatPerGame(value: number | null | undefined): string {
	if (!isNumber(value)) return EMPTY;
	return `${formatDecimal(value)} / partie`;
}

/** Plain integer with French grouping: `127`. */
export function formatInt(value: number | null | undefined): string {
	if (!isNumber(value)) return EMPTY;
	return integerFormat.format(value);
}

function toDate(value: Date | string): Date {
	return value instanceof Date ? value : new Date(value);
}

/** `06/12/2026`, for tables. */
export function formatDate(value: Date | string): string {
	return toDate(value).toLocaleDateString('fr-FR', {
		day: '2-digit',
		month: '2-digit',
		year: 'numeric'
	});
}

/** `samedi 6 décembre`, for headers. */
export function formatLongDate(value: Date | string): string {
	return toDate(value).toLocaleDateString('fr-FR', {
		weekday: 'long',
		day: 'numeric',
		month: 'long'
	});
}

/** `02:53`. */
export function formatTime(value: Date | string): string {
	return toDate(value).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/** `Soirée du 5 au 6 déc. 2026`, from the date the evening starts. */
export function formatEvening(start: Date): string {
	const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
	const monthYear = (d: Date) => d.toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
	if (start.getMonth() === end.getMonth()) {
		return `Soirée du ${start.getDate()} au ${end.getDate()} ${monthYear(end)}`;
	}
	const startLabel = start.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
	return `Soirée du ${startLabel} au ${end.getDate()} ${monthYear(end)}`;
}

/** `nov.`, with the year on January (`janv. 2026`), for month axes. Other days: `21 déc.`. */
export function formatMonthTick(date: Date): string {
	if (date.getDate() !== 1) {
		return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
	}
	return date.toLocaleDateString('fr-FR', {
		month: 'short',
		year: date.getMonth() === 0 ? 'numeric' : undefined
	});
}

/** `du 14/03/2026 au 11/04/2026`, `le 14/03/2026` within a day, `depuis le 12/12/2026 · en cours`. */
export function formatPeriod(from: Date | string, to: Date | string, ongoing: boolean): string {
	const [start, end] = [formatDate(from), formatDate(to)];
	if (ongoing) return `depuis le ${start} · en cours`;
	return start === end ? `le ${start}` : `du ${start} au ${end}`;
}

/** `2 balles`, `1 verre`: French plural for a count. */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
	return `${count} ${count > 1 ? pluralForm : singular}`;
}
