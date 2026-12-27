/** Noon (local time) that opens the evening a date belongs to. An evening runs from noon to noon. */
export function eveningStart(date: Date | string): Date {
	const d = new Date(date);
	const day = d.getHours() < 12 ? d.getDate() - 1 : d.getDate();
	return new Date(d.getFullYear(), d.getMonth(), day, 12);
}
