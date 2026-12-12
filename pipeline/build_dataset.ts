import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAW_DIR = resolve(__dirname, 'data', 'raw');
const OUT_DIR = resolve(__dirname, 'data', 'processed');
const LEXICON_PATH = resolve(__dirname, 'lexicons', 'expressions.json');
const WEB_STATIC_DATA_DIR = resolve(__dirname, '..', 'static', 'data');

const ARABIC_DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const ALEF_VARIANTS_RE = /[أإآٱ]/g;

interface LexiconConfig {
	arabic_negations: string[];
	arabic_stopwords: string[];
	themes: Record<string, { label: string; roots: string[] }>;
}

interface RawBundleSurah {
	id: number;
	name: string;
	transliteration: string;
	translation: string;
	type: string;
	total_verses: number;
	verses: Array<{
		id: number;
		text: string;
		translation: string;
	}>;
}

interface Token {
	word: string;
	lemma: string;
	root: string;
	pos: string;
}

// Standard starting surah:ayah boundaries for Juz 1..30 (Madinah Mushaf)
const JUZ_STARTS: Array<[number, number, number]> = [
	[1, 1, 1], [2, 2, 142], [3, 2, 253], [4, 3, 93], [5, 4, 24],
	[6, 4, 148], [7, 5, 82], [8, 6, 111], [9, 7, 88], [10, 8, 41],
	[11, 9, 93], [12, 11, 6], [13, 12, 53], [14, 15, 1], [15, 17, 1],
	[16, 18, 75], [17, 21, 1], [18, 23, 1], [19, 25, 21], [20, 27, 56],
	[21, 29, 46], [22, 33, 31], [23, 36, 28], [24, 39, 32], [25, 41, 47],
	[26, 46, 1], [27, 51, 31], [28, 58, 1], [29, 67, 1], [30, 78, 1]
];

function getJuz(surah: number, ayah: number): number {
	let currentJuz = 1;
	for (const [juz, s, a] of JUZ_STARTS) {
		if (surah > s || (surah === s && ayah >= a)) {
			currentJuz = juz;
		} else {
			break;
		}
	}
	return currentJuz;
}

function stripDiacritics(text: string): string {
	return text.replace(ARABIC_DIACRITICS_RE, '').replace(ALEF_VARIANTS_RE, 'ا');
}

function formatRoot(rawRoot: string): string {
	return rawRoot.trim().split('').join(' ');
}

async function parseMorphologyTxt(
	filepath: string
): Promise<Map<string, Token[]>> {
	const raw = await readFile(filepath, 'utf-8');
	// Group segments by surah:ayah:wordIdx
	const wordMap = new Map<string, { surah: number; ayah: number; wordIdx: number; parts: string[]; lemma: string; root: string; pos: string }>();

	for (const line of raw.split(/\r?\n/)) {
		if (!line) continue;
		const cols = line.split('\t');
		if (cols.length < 4) continue;
		const [loc, form, posTag, features] = cols;
		const locParts = loc.split(':');
		if (locParts.length < 4) continue;

		const surah = Number(locParts[0]);
		const ayah = Number(locParts[1]);
		const wordIdx = Number(locParts[2]);
		const wordKey = `${surah}:${ayah}:${wordIdx}`;

		let entry = wordMap.get(wordKey);
		if (!entry) {
			entry = { surah, ayah, wordIdx, parts: [], lemma: '', root: '', pos: '' };
			wordMap.set(wordKey, entry);
		}
		entry.parts.push(form);

		let segRoot = '';
		let segLem = '';
		for (const feat of features.split('|')) {
			if (feat.startsWith('ROOT:')) segRoot = formatRoot(feat.slice(5));
			else if (feat.startsWith('LEM:')) segLem = feat.slice(4);
		}

		// Prefer content-bearing stem over prefix/suffix
		const isAffix = features.includes('PREF') || features.includes('SUFF');
		if (segRoot) {
			entry.root = segRoot;
			entry.pos = posTag;
		} else if (!entry.pos && !isAffix) {
			entry.pos = posTag;
		}
		if (segLem && (!entry.lemma || !isAffix)) {
			entry.lemma = segLem;
		}
		if (!entry.pos) entry.pos = posTag;
	}

	const verseTokens = new Map<string, Token[]>();
	const sortedWords = Array.from(wordMap.values()).sort(
		(a, b) => a.surah - b.surah || a.ayah - b.ayah || a.wordIdx - b.wordIdx
	);

	for (const w of sortedWords) {
		const verseKey = `${w.surah}:${w.ayah}`;
		let list = verseTokens.get(verseKey);
		if (!list) {
			list = [];
			verseTokens.set(verseKey, list);
		}
		list.push({
			word: w.parts.join(''),
			lemma: w.lemma,
			root: w.root,
			pos: w.pos
		});
	}

	return verseTokens;
}

function scoreExpressions(
	tokens: Token[],
	normalizedText: string,
	negations: Set<string>,
	themeMap: Map<string, Set<string>>
): Record<string, number> {
	const wordsNorm = normalizedText.split(/\s+/);
	const hasNegation = wordsNorm.some((w) => negations.has(w));
	const roots = tokens.map((t) => t.root).filter(Boolean);
	const totalRoots = Math.max(roots.length, 1);

	const scores: Record<string, number> = {};
	for (const [theme, lexicon] of themeMap.entries()) {
		const matches = roots.filter((r) => lexicon.has(r)).length;
		let rawScore = Math.min(1.0, (matches / totalRoots) * 2.5);
		if (hasNegation && rawScore > 0) {
			rawScore *= 0.65;
		}
		scores[theme] = Math.round(rawScore * 1000) / 1000;
	}
	return scores;
}

const QASAM_OPENERS = new Set([
	'والسماء', 'والطارق', 'والفجر', 'والشمس', 'والليل', 'والضحى', 'والتين',
	'والعاديات', 'والعصر', 'والصافات', 'والذاريات', 'والطور', 'والنجم',
	'والمرسلات', 'والنازعات', 'والبروج', 'والقمر', 'والكتاب', 'والقران', 'والقلم'
]);

function detectUslub(tokens: Token[], normalizedText: string): string[] {
	const tags: string[] = [];
	const words = normalizedText.trim().split(/\s+/);
	const firstWord = words[0] ?? '';

	// 1. Perintah "Qul" (Katakanlah)
	if (firstWord === 'قل' || words.includes('قل')) {
		tags.push('qul');
	}

	// 2. Ayat Doa (Munajat)
	if (
		normalizedText.includes('ربنا') ||
		normalizedText.includes('اللهم') ||
		words.some((w) => w === 'ربي' || w === 'رب') &&
			(normalizedText.includes('اغفر') ||
				normalizedText.includes('ارحم') ||
				normalizedText.includes('هب') ||
				normalizedText.includes('زدني') ||
				normalizedText.includes('اعوذ') ||
				normalizedText.includes('اني'))
	) {
		tags.push('doa');
	}

	// 3. Perumpamaan (Amtsal)
	const hasMathalRoot = tokens.some((t) => t.root === 'م ث ل');
	if (
		hasMathalRoot &&
		(normalizedText.includes('مثل') || normalizedText.includes('امثال'))
	) {
		tags.push('amtsal');
	}

	// 4. Sumpah Ilahi (Aqsamul Qur'an)
	if (
		QASAM_OPENERS.has(firstWord) ||
		normalizedText.startsWith('لا اقسم') ||
		normalizedText.startsWith('فلا اقسم')
	) {
		tags.push('qasam');
	}

	return tags;
}

async function main() {
	const bundlePath = resolve(RAW_DIR, 'quran_id_bundle.json');
	const morphPath = resolve(RAW_DIR, 'quran-morphology.txt');

	if (!existsSync(bundlePath)) {
		throw new Error(`Missing ${bundlePath}`);
	}

	const lexiconData = JSON.parse(await readFile(LEXICON_PATH, 'utf-8')) as LexiconConfig;
	const negations = new Set(lexiconData.arabic_negations);
	const stopwords = new Set(lexiconData.arabic_stopwords);
	const themeMap = new Map(
		Object.entries(lexiconData.themes).map(([k, v]) => [k, new Set(v.roots)])
	);

	const bundle = JSON.parse(await readFile(bundlePath, 'utf-8')) as RawBundleSurah[];
	const morphologyMap = existsSync(morphPath)
		? await parseMorphologyTxt(morphPath)
		: new Map<string, Token[]>();

	const verses = [];
	const rootFreq = new Map<string, number>();
	const lemmaFreq = new Map<string, number>();
	const surahRootMatrix = new Map<number, Map<string, number>>();
	const revelationSums: Record<'Makkiyah' | 'Madaniyah', Record<string, number>> = {
		Makkiyah: {},
		Madaniyah: {}
	};
	const revelationCounts: Record<'Makkiyah' | 'Madaniyah', number> = {
		Makkiyah: 0,
		Madaniyah: 0
	};
	const surahSummary = [];

	let globalId = 0;

	for (const surah of bundle) {
		const surahNum = surah.id;
		const revType: 'Makkiyah' | 'Madaniyah' =
			surah.type.toLowerCase() === 'meccan' ? 'Makkiyah' : 'Madaniyah';
		const sMatrix = new Map<string, number>();
		surahRootMatrix.set(surahNum, sMatrix);

		for (const aya of surah.verses) {
			globalId += 1;
			const ayahNum = aya.id;
			const textUthmani = aya.text;
			const textNorm = stripDiacritics(textUthmani);
			const tokens = morphologyMap.get(`${surahNum}:${ayahNum}`) ?? [];
			const exprScores = scoreExpressions(tokens, textNorm, negations, themeMap);
			const uslub = detectUslub(tokens, textNorm);

			for (const tok of tokens) {
				if (tok.root && !stopwords.has(stripDiacritics(tok.word))) {
					rootFreq.set(tok.root, (rootFreq.get(tok.root) ?? 0) + 1);
					sMatrix.set(tok.root, (sMatrix.get(tok.root) ?? 0) + 1);
				}
				if (tok.lemma) {
					lemmaFreq.set(tok.lemma, (lemmaFreq.get(tok.lemma) ?? 0) + 1);
				}
			}

			revelationCounts[revType] += 1;
			for (const [theme, score] of Object.entries(exprScores)) {
				revelationSums[revType][theme] = (revelationSums[revType][theme] ?? 0) + score;
			}

			verses.push({
				id: globalId,
				surah_number: surahNum,
				surah_name: surah.transliteration,
				revelation_type: revType,
				juz: getJuz(surahNum, ayahNum),
				ayah_number: ayahNum,
				text_uthmani: textUthmani,
				text_normalized: textNorm,
				translation_id: aya.translation,
				tokens,
				expression_scores: exprScores,
				uslub
			});
		}

		const topSurahRoots = Object.fromEntries(
			Array.from(sMatrix.entries())
				.sort((a, b) => b[1] - a[1])
				.slice(0, 15)
		);

		surahSummary.push({
			surah_number: surahNum,
			surah_name: surah.transliteration,
			revelation_type: revType,
			top_roots: topSurahRoots
		});
	}

	const revelationComparison: Record<string, Record<string, number>> = {};
	for (const revType of ['Makkiyah', 'Madaniyah'] as const) {
		const count = Math.max(revelationCounts[revType], 1);
		revelationComparison[revType] = {};
		for (const theme of themeMap.keys()) {
			revelationComparison[revType][theme] =
				Math.round(((revelationSums[revType][theme] ?? 0) / count) * 10000) / 10000;
		}
	}

	const topRoots = Array.from(rootFreq.entries())
		.sort((a, b) => b[1] - a[1])
		.slice(0, 100)
		.map(([root, count]) => ({ root, count }));

	const topLemmas = Array.from(lemmaFreq.entries())
		.sort((a, b) => b[1] - a[1])
		.slice(0, 100)
		.map(([lemma, count]) => ({ lemma, count }));

	const aggregates = {
		total_verses: verses.length,
		top_roots: topRoots,
		top_lemmas: topLemmas,
		revelation_comparison: revelationComparison,
		surah_summary: surahSummary
	};

	await mkdir(OUT_DIR, { recursive: true });
	await mkdir(WEB_STATIC_DATA_DIR, { recursive: true });

	const versesOut = resolve(OUT_DIR, 'quran_verses.json');
	const aggOut = resolve(OUT_DIR, 'quran_aggregates.json');

	await writeFile(versesOut, JSON.stringify(verses), 'utf-8');
	await writeFile(aggOut, JSON.stringify(aggregates, null, 2), 'utf-8');

	await copyFile(versesOut, resolve(WEB_STATIC_DATA_DIR, 'quran_verses.json'));
	await copyFile(aggOut, resolve(WEB_STATIC_DATA_DIR, 'quran_aggregates.json'));

	console.log(`Built ${verses.length} verses across ${surahSummary.length} surahs.`);
	console.log(`Copied outputs to ${WEB_STATIC_DATA_DIR}`);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
