import { json } from '@sveltejs/kit';

/**
 * An error with an HTTP status, thrown from deep inside a handler (often from a
 * transaction, which it also rolls back) and turned into `json({ error }, { status })`.
 */
export class ApiError extends Error {
	constructor(
		public status: number,
		message: string
	) {
		super(message);
	}
}

/** Turns an `ApiError` into its JSON response; anything else is rethrown (→ 500). */
export function errorResponse(err: unknown): Response {
	if (err instanceof ApiError) return json({ error: err.message }, { status: err.status });
	throw err;
}

/** Positive integer from a route param, or null. */
export function parseId(value: string | undefined): number | null {
	const id = Number(value);
	return Number.isInteger(id) && id > 0 ? id : null;
}
