import type { ExpressionScores, QuranVerse, RevelationType, UslubType } from '#lib/types/quran.js';

export type PosFilter = 'all' | 'N' | 'V' | 'ADJ' | 'PN';
export type LengthBand = 'all' | 'short' | 'medium' | 'long';
export type ThemeFilter = 'all' | keyof ExpressionScores | 'targhib_tarhib';
export type NegationMode = 'all' | 'without_negation' | 'with_negation';

export interface QuranFilters {
	phase: 'all' | RevelationType;
	juz: number | 'all';
	surah: number | 'all';
	pos: PosFilter;
	excludeAuxiliary: boolean;
	lengthBand: LengthBand;
	theme: ThemeFilter;
	minThemeScore: number;
	uslub: 'all' | UslubType;
	negationMode: NegationMode;
	searchQuery: string;
}

export const DEFAULT_FILTERS: QuranFilters = {
	phase: 'all',
	juz: 'all',
	surah: 'all',
	pos: 'all',
	excludeAuxiliary: false,
	lengthBand: 'all',
	theme: 'all',
	minThemeScore: 0.35,
	uslub: 'all',
	negationMode: 'all',
	searchQuery: ''
};

// High-frequency structural/auxiliary roots that often mask thematic nouns/verbs
const AUXILIARY_ROOTS = new Set(['ق و ل', 'ك و ن', 'أ ت ي', 'ج ع ل', 'ذ ه ب', 'ر أ ي']);

const ARABIC_NEGATIONS = new Set(['لا', 'لم', 'لن', 'ما', 'ليس', 'ليست', 'غير', 'إلا']);

const ID_STOPWORDS = new Set([
	'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'pada', 'dengan', 'adalah', 'itu', 'ini',
	'mereka', 'kamu', 'kami', 'aku', 'dia', 'nya', 'tidak', 'akan', 'telah', 'atau',
	'jika', 'apabila', 'karena', 'bahwa', 'sesungguhnya', 'sungguh', 'maka', 'agar',
	'supaya', 'oleh', 'dalam', 'atas', 'kepada', 'sebagai', 'orang', 'orang-orang',
	'apa', 'siapa', 'bila', 'pun', 'juga', 'lagi', 'tetapi', 'namun', 'sedangkan',
	'bukan', 'jangan', 'tiada', 'ada', 'para', 'bagi', 'tentang', 'antara', 'seperti',
	'yaitu', 'yakni', 'lalu', 'kemudian', 'serta', 'hingga', 'sampai', 'ketika', 'saat',
	'lebih', 'paling', 'sangat', 'benar-benar', 'hanya', 'saja', 'wahai', 'katakanlah',
	'allah', 'tuhan', 'engkau', 'mu', 'ku'
]);

const LATIN_TO_ARABIC: Record<string, string> = {
	a: 'أ', b: 'ب', t: 'ت', j: 'ج', h: 'ح', x: 'خ', d: 'د', r: 'ر', z: 'ز',
	s: 'س', c: 'ش', q: 'ق', k: 'ك', l: 'ل', m: 'م', n: 'ن', w: 'و', y: 'ي',
	f: 'ف', g: 'غ', u: 'ع', e: 'ع', i: 'ي', o: 'و'
};

/**
 * Convert simple Latin root queries (e.g. "r-h-m" or "rhm") into spaced Arabic root letters.
 */
export function parseLatinRootQuery(query: string): string | null {
	const cleaned = query.trim().toLowerCase();
	if (!/^[a-z](?:-[a-z]){1,3}$|^[a-z]{3}$/.test(cleaned)) return null;
	const letters = cleaned.includes('-') ? cleaned.split('-') : cleaned.split('');
	if (letters.some((ch) => !LATIN_TO_ARABIC[ch])) return null;
	return letters.map((ch) => LATIN_TO_ARABIC[ch]).join(' ');
}

export function hasVerseNegation(verse: QuranVerse): boolean {
	return verse.text_normalized.split(/\s+/).some((w) => ARABIC_NEGATIONS.has(w));
}

export function filterVerses(verses: QuranVerse[], filters: QuranFilters): QuranVerse[] {
	const q = filters.searchQuery.trim().toLowerCase();
	const latinRoot = q ? parseLatinRootQuery(q) : null;

	return verses.filter((v) => {
		if (filters.phase !== 'all' && v.revelation_type !== filters.phase) return false;
		if (filters.juz !== 'all' && v.juz !== filters.juz) return false;
		if (filters.surah !== 'all' && v.surah_number !== filters.surah) return false;

		if (filters.lengthBand !== 'all') {
			const wordCount = v.tokens.length || v.text_normalized.split(/\s+/).length;
			if (filters.lengthBand === 'short' && wordCount > 7) return false;
			if (filters.lengthBand === 'medium' && (wordCount <= 7 || wordCount > 20)) return false;
			if (filters.lengthBand === 'long' && wordCount <= 20) return false;
		}

		if (filters.theme !== 'all') {
			if (filters.theme === 'targhib_tarhib') {
				if (
					v.expression_scores.rahmat_ampunan < 0.4 ||
					v.expression_scores.peringatan_azab < 0.4
				) {
					return false;
				}
			} else if ((v.expression_scores[filters.theme] ?? 0) < filters.minThemeScore) {
				return false;
			}
		}

		if (filters.uslub !== 'all' && !(v.uslub ?? []).includes(filters.uslub)) {
			return false;
		}

		if (filters.negationMode !== 'all') {
			const neg = hasVerseNegation(v);
			if (filters.negationMode === 'with_negation' && !neg) return false;
			if (filters.negationMode === 'without_negation' && neg) return false;
		}

		if (filters.pos !== 'all') {
			const hasPos = v.tokens.some((t) => t.pos === filters.pos && t.root);
			if (!hasPos) return false;
		}

		if (q) {
			const matchesTranslation = v.translation_id.toLowerCase().includes(q);
			const matchesArabic = v.text_normalized.includes(q);
			const matchesSurah = v.surah_name.toLowerCase().includes(q);
			const matchesRoot =
				v.tokens.some((t) => t.root === q || (latinRoot !== null && t.root === latinRoot));
			if (!matchesTranslation && !matchesArabic && !matchesSurah && !matchesRoot) return false;
		}

		return true;
	});
}

export interface LiveMetrics {
	totalVerses: number;
	totalTokens: number;
	topRoots: Array<{ root: string; count: number }>;
	topLemmas: Array<{ lemma: string; count: number }>;
	topIndonesianWords: Array<{ word: string; count: number }>;
	revelationComparison: Record<RevelationType, ExpressionScores>;
	overallExpressions: ExpressionScores;
	surahCounts: Map<number, number>;
}

export function computeLiveMetrics(
	filteredVerses: QuranVerse[],
	filters: QuranFilters,
	selectedRoot: string | null
): LiveMetrics {
	const rootFreq = new Map<string, number>();
	const lemmaFreq = new Map<string, number>();
	const idWordFreq = new Map<string, number>();
	const surahCounts = new Map<number, number>();

	const emptyScores = (): Record<keyof ExpressionScores, number> => ({
		rahmat_ampunan: 0,
		peringatan_azab: 0,
		tauhid_akidah: 0,
		hukum_syariat: 0,
		kisah_sejarah: 0,
		hari_akhir: 0,
		alam_kauniyah: 0,
		akhlak_sosial: 0,
		ilmu_akal: 0
	});

	const revSums: Record<RevelationType, Record<keyof ExpressionScores, number>> = {
		Makkiyah: emptyScores(),
		Madaniyah: emptyScores()
	};
	const revCounts: Record<RevelationType, number> = { Makkiyah: 0, Madaniyah: 0 };
	const overallSums: Record<keyof ExpressionScores, number> = emptyScores();

	const q = filters.searchQuery.trim().toLowerCase();
	let totalTokens = 0;

	for (const v of filteredVerses) {
		revCounts[v.revelation_type] += 1;
		for (const key of Object.keys(overallSums) as Array<keyof ExpressionScores>) {
			const val = v.expression_scores[key] ?? 0;
			revSums[v.revelation_type][key] += val;
			overallSums[key] += val;
		}

		let verseSurahHit = 0;
		for (const tok of v.tokens) {
			totalTokens += 1;
			if (filters.pos !== 'all' && tok.pos !== filters.pos) continue;
			if (filters.excludeAuxiliary && AUXILIARY_ROOTS.has(tok.root)) continue;

			if (tok.root) {
				rootFreq.set(tok.root, (rootFreq.get(tok.root) ?? 0) + 1);
				if (selectedRoot) {
					if (tok.root === selectedRoot) verseSurahHit += 1;
				} else if (!q) {
					verseSurahHit += 1;
				}
			}
			if (tok.lemma) {
				lemmaFreq.set(tok.lemma, (lemmaFreq.get(tok.lemma) ?? 0) + 1);
			}
		}

		// If user typed a search query and didn't click a root, count query matches per surah
		if (q && !selectedRoot) {
			const idMatches = v.translation_id.toLowerCase().split(q).length - 1;
			verseSurahHit = Math.max(idMatches, 1);
		}

		if (verseSurahHit > 0) {
			surahCounts.set(v.surah_number, (surahCounts.get(v.surah_number) ?? 0) + verseSurahHit);
		}

		// Indonesian keyword frequency
		const cleanWords = v.translation_id
			.toLowerCase()
			.replace(/[^a-z\s-]/g, ' ')
			.split(/\s+/);
		for (const w of cleanWords) {
			if (w.length < 3 || ID_STOPWORDS.has(w)) continue;
			idWordFreq.set(w, (idWordFreq.get(w) ?? 0) + 1);
		}
	}

	const toScores = (
		sums: Record<keyof ExpressionScores, number>,
		count: number
	): ExpressionScores => {
		const denom = Math.max(count, 1);
		return {
			rahmat_ampunan: sums.rahmat_ampunan / denom,
			peringatan_azab: sums.peringatan_azab / denom,
			tauhid_akidah: sums.tauhid_akidah / denom,
			hukum_syariat: sums.hukum_syariat / denom,
			kisah_sejarah: sums.kisah_sejarah / denom,
			hari_akhir: sums.hari_akhir / denom,
			alam_kauniyah: sums.alam_kauniyah / denom,
			akhlak_sosial: sums.akhlak_sosial / denom,
			ilmu_akal: sums.ilmu_akal / denom
		};
	};

	const sortTop = <K extends string>(map: Map<string, number>, keyName: K) =>
		Array.from(map.entries())
			.sort((a, b) => b[1] - a[1])
			.slice(0, 15)
			.map(([val, count]) => ({ [keyName]: val, count }) as Record<K, string> & { count: number });

	return {
		totalVerses: filteredVerses.length,
		totalTokens,
		topRoots: sortTop(rootFreq, 'root'),
		topLemmas: sortTop(lemmaFreq, 'lemma'),
		topIndonesianWords: sortTop(idWordFreq, 'word'),
		revelationComparison: {
			Makkiyah: toScores(revSums.Makkiyah, revCounts.Makkiyah),
			Madaniyah: toScores(revSums.Madaniyah, revCounts.Madaniyah)
		},
		overallExpressions: toScores(overallSums, filteredVerses.length),
		surahCounts
	};
}

export const POS_LABELS: Record<string, string> = {
	N: 'Kata Benda (Ism)',
	V: "Kata Kerja (Fi'il)",
	ADJ: 'Kata Sifat (Shifah)',
	PN: 'Nama Diri / Allah',
	P: 'Huruf / Preposisi',
	PRON: 'Kata Ganti (Dhamir)',
	CONJ: 'Kata Sambung',
	NEG: 'Partikel Negasi',
	REL: 'Kata Sambung (Maushul)',
	DEM: 'Kata Tunjuk (Isyarah)',
	T: 'Keterangan Waktu',
	LOC: 'Keterangan Tempat'
};

export const THEME_LABELS: Record<keyof ExpressionScores, { label: string; color: string }> = {
	rahmat_ampunan: { label: 'Rahmat & Pengampunan', color: '#10b981' },
	peringatan_azab: { label: 'Peringatan & Azab', color: '#f59e0b' },
	tauhid_akidah: { label: 'Tauhid & Keimanan', color: '#0ea5e9' },
	hukum_syariat: { label: 'Hukum & Syariat', color: '#8b5cf6' },
	kisah_sejarah: { label: 'Kisah & Sejarah', color: '#ec4899' },
	hari_akhir: { label: 'Hari Akhir & Kiamat', color: '#ef4444' },
	alam_kauniyah: { label: 'Alam (Kauniyah)', color: '#14b8a6' },
	akhlak_sosial: { label: 'Akhlak & Sosial', color: '#84cc16' },
	ilmu_akal: { label: 'Ilmu & Akal', color: '#6366f1' }
};

export function computeVerseDetailAnalytics(verse: QuranVerse, allVerses: QuranVerse[]) {
	const targetRoots = new Set(verse.tokens.map((t) => t.root).filter(Boolean));
	const globalRootCounts = new Map<string, number>();
	const posCounts = new Map<string, number>();

	for (const tok of verse.tokens) {
		const posKey = tok.pos || 'LAINNYA';
		posCounts.set(posKey, (posCounts.get(posKey) ?? 0) + 1);
	}

	const relatedScored: Array<{ verse: QuranVerse; sharedRoots: string[]; score: number }> = [];

	for (const v of allVerses) {
		const vRoots = new Set<string>();
		for (const tok of v.tokens) {
			if (tok.root && targetRoots.has(tok.root)) {
				globalRootCounts.set(tok.root, (globalRootCounts.get(tok.root) ?? 0) + 1);
				vRoots.add(tok.root);
			}
		}
		if (v.id !== verse.id && vRoots.size > 0) {
			relatedScored.push({
				verse: v,
				sharedRoots: Array.from(vRoots),
				score: vRoots.size
			});
		}
	}

	relatedScored.sort((a, b) => b.score - a.score || a.verse.id - b.verse.id);

	return {
		uniqueRoots: Array.from(targetRoots),
		globalRootCounts,
		posBreakdown: Array.from(posCounts.entries())
			.map(([pos, count]) => ({ pos, label: POS_LABELS[pos] ?? pos, count }))
			.sort((a, b) => b.count - a.count),
		relatedVerses: relatedScored.slice(0, 5),
		hasNegation: hasVerseNegation(verse)
	};
}
