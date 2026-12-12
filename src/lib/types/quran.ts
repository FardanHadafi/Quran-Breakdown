export type RevelationType = 'Makkiyah' | 'Madaniyah';

export type UslubType = 'doa' | 'amtsal' | 'qul' | 'qasam';

export interface QuranToken {
	word: string;
	lemma: string;
	root: string;
	pos: string;
}

export interface ExpressionScores {
	rahmat_ampunan: number;
	peringatan_azab: number;
	tauhid_akidah: number;
	hukum_syariat: number;
	kisah_sejarah: number;
	hari_akhir: number;
	alam_kauniyah: number;
	akhlak_sosial: number;
	ilmu_akal: number;
}

export interface QuranVerse {
	id: number;
	surah_number: number;
	surah_name: string;
	revelation_type: RevelationType;
	juz: number;
	ayah_number: number;
	text_uthmani: string;
	text_normalized: string;
	translation_id: string;
	tokens: QuranToken[];
	expression_scores: ExpressionScores;
	uslub: UslubType[];
}

export interface QuranAggregates {
	total_verses: number;
	top_roots: Array<{ root: string; count: number }>;
	top_lemmas: Array<{ lemma: string; count: number }>;
	revelation_comparison: Record<RevelationType, ExpressionScores>;
	surah_summary: Array<{
		surah_number: number;
		surah_name: string;
		revelation_type: RevelationType;
		top_roots: Record<string, number>;
	}>;
}
