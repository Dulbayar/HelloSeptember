import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { searchEmployees } from '$lib/server/employees';

export const GET: RequestHandler = async ({ url }) => {
	const q = url.searchParams.get('q') ?? '';
	if (q.trim().length < 2) return json([]);

	const results = await searchEmployees(q);
	return json(results);
};
