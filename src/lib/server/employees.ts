import { supabaseAdmin } from './supabase';

// Only these columns are ever allowed to leave the server for a directory
// search. Do not widen this without checking who consumes the response —
// `employees` also has email/phone/birthdate/etc, none of which should ever
// reach the client.
const DIRECTORY_COLUMNS = 'empid,empfname,emplname,depname,positionname';

export interface DirectoryEntry {
	empid: string;
	empfname: string;
	emplname: string;
	depname: string;
	positionname: string;
}

interface SearchableEntry extends DirectoryEntry {
	textCyrillic: string;
	textLatin: string;
	firstNameCyrillic: string;
	firstNameLatin: string;
}

// Mongolian Cyrillic → Latin, using the same scheme as Mongolian passports
// (e.g. Сүхбаатар → Sukhbaatar) so a query typed on a Latin keyboard still
// matches names/departments/positions that are stored in Cyrillic.
const CYRILLIC_TO_LATIN: Record<string, string> = {
	а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'ye', ё: 'yo', ж: 'j', з: 'z',
	и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', ө: 'u', п: 'p',
	р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch',
	ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya'
};

function transliterate(text: string): string {
	let out = '';
	for (const ch of text.toLowerCase()) {
		out += CYRILLIC_TO_LATIN[ch] ?? ch;
	}
	return out;
}

// The whole directory is ~900 rows of just names/dept/position — small enough
// to hold in memory and search in JS, which is what makes Latin-query
// transliteration practical (PostgREST/ILIKE can't do it against Cyrillic
// columns). Cached briefly so a burst of debounced keystrokes doesn't refetch
// the whole table each time.
const CACHE_TTL_MS = 2 * 60 * 1000;
let cache: { entries: SearchableEntry[]; expiresAt: number } | null = null;

async function getDirectory(): Promise<SearchableEntry[]> {
	if (cache && cache.expiresAt > Date.now()) return cache.entries;

	const { data, error } = await supabaseAdmin
		.schema('private')
		.from('employees')
		.select(DIRECTORY_COLUMNS)
		.limit(5000);

	if (error) throw error;

	const entries = (data ?? []).map((e) => {
		const firstNameCyrillic = e.empfname.toLowerCase();
		const combined = `${e.empfname} ${e.emplname} ${e.depname} ${e.positionname}`.toLowerCase();
		return {
			...e,
			firstNameCyrillic,
			firstNameLatin: transliterate(firstNameCyrillic),
			textCyrillic: combined,
			textLatin: transliterate(combined)
		};
	});

	cache = { entries, expiresAt: Date.now() + CACHE_TTL_MS };
	return entries;
}

const RESULT_LIMIT = 20;

function firstNameRank(entry: SearchableEntry, q: string): number {
	if (entry.firstNameCyrillic.startsWith(q) || entry.firstNameLatin.startsWith(q)) return 0;
	if (entry.firstNameCyrillic.includes(q) || entry.firstNameLatin.includes(q)) return 1;
	return 2;
}

export async function searchEmployees(rawQuery: string): Promise<DirectoryEntry[]> {
	const q = rawQuery.trim().toLowerCase().slice(0, 100);
	if (!q) return [];

	const directory = await getDirectory();
	const matches = directory.filter((e) => e.textCyrillic.includes(q) || e.textLatin.includes(q));

	matches.sort((a, b) => firstNameRank(a, q) - firstNameRank(b, q));

	return matches.slice(0, RESULT_LIMIT).map(({ empid, empfname, emplname, depname, positionname }) => ({
		empid,
		empfname,
		emplname,
		depname,
		positionname
	}));
}

export async function getEmployeeForMessage(empid: string) {
	const { data, error } = await supabaseAdmin
		.schema('private')
		.from('employees')
		.select('empid,empfname,emplname,email')
		.eq('empid', empid)
		.single();

	if (error) throw error;
	return data;
}
