// Side colours as Tailwind token classes (style guide §3.3). Side A = blue, side B = red.

export type Side = 'A' | 'B';

/** Name of each side in the UI. « Amine side » / « Robin side » is the group's own idiom: keep it as is. */
export const SIDE_NAME: Record<Side, string> = { A: 'Amine side', B: 'Robin side' };

export const SIDE_CLASSES = {
	A: {
		fill: 'bg-side-a',
		text: 'text-side-a-text',
		soft: 'bg-side-a-soft',
		/** Colour of every border (chips, underlines) */
		border: 'border-side-a',
		/** Colour of the left border only: pair it with `border-l-[3px]` for a side bar */
		barColor: 'border-l-side-a',
		ring: 'ring-side-a'
	},
	B: {
		fill: 'bg-side-b',
		text: 'text-side-b-text',
		soft: 'bg-side-b-soft',
		border: 'border-side-b',
		barColor: 'border-l-side-b',
		ring: 'ring-side-b'
	}
} as const;

export function otherSide(side: Side): Side {
	return side === 'A' ? 'B' : 'A';
}
