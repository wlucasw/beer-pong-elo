// Player tags and side labels (style guide §7).

const UPPER = (s: string) => s.toLocaleUpperCase('fr-FR');

function letters(s: string): string[] {
	return Array.from(s);
}

/** Rule 1: first 3 letters of the first word (shorter names kept as is). */
function baseTag(name: string): string {
	const first = letters(name.trim().split(/\s+/)[0] ?? '');
	return UPPER(first.slice(0, 3).join(''));
}

/** Rule 2: first 2 letters + last letter of the full name without spaces. */
function clashTag(name: string): string {
	const compact = letters(name.replace(/\s+/g, ''));
	if (compact.length < 3) return UPPER(compact.join(''));
	return UPPER(compact.slice(0, 2).join('') + compact[compact.length - 1]);
}

/**
 * Tags for every name in one view, e.g. `Ken → KEN`, `Lucas` + `Lucas C` → `LUS`, `LUC`.
 * Tags are unique within the view.
 */
export function playerTags(namesInView: string[]): Map<string, string> {
	const names = Array.from(new Set(namesInView));
	const byBase = new Map<string, string[]>();
	for (const name of names) {
		const tag = baseTag(name);
		byBase.set(tag, [...(byBase.get(tag) ?? []), name]);
	}

	const tags = new Map<string, string>();
	for (const [tag, group] of byBase) {
		for (const name of group) tags.set(name, group.length > 1 ? clashTag(name) : tag);
	}

	// Rule 3: still equal → first 2 letters + a digit (`LUC`, `LU2`)
	const seen = new Map<string, number>();
	for (const name of names) {
		const tag = tags.get(name)!;
		const count = (seen.get(tag) ?? 0) + 1;
		seen.set(tag, count);
		if (count > 1) tags.set(name, letters(tag).slice(0, 2).join('') + count);
	}
	return tags;
}

/** Tag of one player, made unique against the other names in the same view. */
export function playerTag(name: string, namesInView: string[] = []): string {
	return playerTags([...namesInView, name]).get(name) ?? baseTag(name);
}

function firstName(name: string): string {
	return name.trim().split(/\s+/)[0] ?? name;
}

/** `KEN·NOÉ` (up to 3 players), else `KEN +3`. For the scoreboard and tight cells. */
export function sideTagLabel(names: string[], tags: Map<string, string>): string {
	const list = names.map((n) => tags.get(n) ?? baseTag(n));
	if (list.length <= 3) return list.join('·');
	return `${list[0]} +${list.length - 1}`;
}

/** `Ken & Noé` (up to 3 players), else `Ken, Lucas +2`. For cards, sheets and modals. */
export function sideNameLabel(names: string[]): string {
	const list = names.map(firstName);
	if (list.length <= 3) return list.join(' & ');
	return `${list[0]}, ${list[1]} +${list.length - 2}`;
}
