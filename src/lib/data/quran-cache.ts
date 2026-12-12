import type { QuranAggregates, QuranVerse } from '#lib/types/quran.js';

const CACHE_NAME = 'quran-breakdown-v1';
const AGGREGATES_URL = '/data/quran_aggregates.json';
const VERSES_URL = '/data/quran_verses.json';

// Layer 1: In-memory singleton promises for instant 0ms navigation between routes
let aggregatesPromise: Promise<QuranAggregates> | null = null;
let versesPromise: Promise<QuranVerse[]> | null = null;

// Layer 2: Browser Cache Storage API for instant reloads & offline resilience
async function fetchWithCacheStorage<T>(url: string): Promise<T> {
	if (typeof caches !== 'undefined') {
		try {
			const cache = await caches.open(CACHE_NAME);
			const cached = await cache.match(url);
			if (cached) {
				return (await cached.json()) as T;
			}

			const response = await fetch(url);
			if (!response.ok) {
				throw new Error(`Gagal memuat ${url} (${response.status})`);
			}

			// Store a clone in Cache Storage without blocking JSON parsing
			cache.put(url, response.clone()).catch(() => {});
			return (await response.json()) as T;
		} catch {
			// Fall back to standard fetch if Cache Storage is unavailable (e.g. private mode)
		}
	}

	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(`Gagal memuat ${url} (${response.status})`);
	}
	return (await response.json()) as T;
}

export function getAggregates(): Promise<QuranAggregates> {
	if (!aggregatesPromise) {
		aggregatesPromise = fetchWithCacheStorage<QuranAggregates>(AGGREGATES_URL).catch((err) => {
			aggregatesPromise = null;
			throw err;
		});
	}
	return aggregatesPromise;
}

export function getVerses(): Promise<QuranVerse[]> {
	if (!versesPromise) {
		versesPromise = fetchWithCacheStorage<QuranVerse[]>(VERSES_URL).catch((err) => {
			versesPromise = null;
			throw err;
		});
	}
	return versesPromise;
}
