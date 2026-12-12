<script lang="ts">
	import { onMount } from 'svelte';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { BookOpen, Moon, Search, Sparkles, Scale, Sun, Info } from '@lucide/svelte';
	import { Card, CardContent, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import GlobalFilterBar from '#lib/components/GlobalFilterBar.svelte';
	import RootFrequencyChart from '#lib/components/charts/RootFrequencyChart.svelte';
	import ExpressionComparisonChart from '#lib/components/charts/ExpressionComparisonChart.svelte';
	import SurahDispersionGrid from '#lib/components/charts/SurahDispersionGrid.svelte';
	import SurahDirectory from '#lib/components/charts/SurahDirectory.svelte';
	import ConcordanceList from '#lib/components/charts/ConcordanceList.svelte';
	import {
		DEFAULT_FILTERS,
		computeLiveMetrics,
		filterVerses,
		type QuranFilters
	} from '#lib/analytics/quran-engine.js';
	import { getAggregates, getVerses } from '#lib/data/quran-cache.js';
	import type { QuranAggregates, QuranVerse } from '#lib/types/quran.js';

	let aggregates = $state<QuranAggregates | null>(null);
	let verses = $state<QuranVerse[]>([]);
	let loading = $state(true);
	let versesLoading = $state(true);
	let errorMsg = $state<string | null>(null);

	let activeTab = $state('overview');
	let filters = $state<QuranFilters>({ ...DEFAULT_FILTERS });
	let selectedRoot = $state<string | null>(null);
	let isDark = $state(false);
	let hydratedFromUrl = $state(false);

	function loadStateFromUrl() {
		const sp = page.url.searchParams;
		const next: QuranFilters = { ...DEFAULT_FILTERS };

		const phase = sp.get('phase');
		if (phase === 'Makkiyah' || phase === 'Madaniyah') next.phase = phase;

		const juz = sp.get('juz');
		if (juz && !Number.isNaN(Number(juz))) next.juz = Number(juz);

		const surah = sp.get('surah');
		if (surah && !Number.isNaN(Number(surah))) next.surah = Number(surah);

		const pos = sp.get('pos');
		if (pos === 'N' || pos === 'V' || pos === 'ADJ' || pos === 'PN') next.pos = pos;

		if (sp.get('aux') === '0') next.excludeAuxiliary = true;

		const len = sp.get('len');
		if (len === 'short' || len === 'medium' || len === 'long') next.lengthBand = len;

		const theme = sp.get('theme');
		if (theme) next.theme = theme as QuranFilters['theme'];

		const minScore = sp.get('min');
		if (minScore && !Number.isNaN(Number(minScore))) next.minThemeScore = Number(minScore);

		const uslub = sp.get('uslub');
		if (uslub === 'doa' || uslub === 'amtsal' || uslub === 'qul' || uslub === 'qasam') {
			next.uslub = uslub;
		}

		const neg = sp.get('neg');
		if (neg === 'with_negation' || neg === 'without_negation') next.negationMode = neg;

		const q = sp.get('q');
		if (q) next.searchQuery = q;

		filters = next;

		const tab = sp.get('tab');
		if (tab === 'overview' || tab === 'dispersion' || tab === 'concordance') {
			activeTab = tab;
		}

		const root = sp.get('root');
		selectedRoot = root || null;
	}

	onMount(async () => {
		loadStateFromUrl();
		hydratedFromUrl = true;
		isDark = document.documentElement.classList.contains('dark');
		try {
			// Load 66 KB aggregates first for instant above-the-fold LCP
			aggregates = await getAggregates();
			loading = false;

			// Hydrate 10.6 MB full corpus in the background for live filtering
			verses = await getVerses();
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat data.';
		} finally {
			loading = false;
			versesLoading = false;
		}
	});

	$effect(() => {
		if (!hydratedFromUrl) return;
		const sp = new URLSearchParams();
		if (filters.phase !== 'all') sp.set('phase', filters.phase);
		if (filters.juz !== 'all') sp.set('juz', String(filters.juz));
		if (filters.surah !== 'all') sp.set('surah', String(filters.surah));
		if (filters.pos !== 'all') sp.set('pos', filters.pos);
		if (filters.excludeAuxiliary) sp.set('aux', '0');
		if (filters.lengthBand !== 'all') sp.set('len', filters.lengthBand);
		if (filters.theme !== 'all') {
			sp.set('theme', filters.theme);
			if (filters.minThemeScore !== 0.35) sp.set('min', String(filters.minThemeScore));
		}
		if (filters.uslub !== 'all') sp.set('uslub', filters.uslub);
		if (filters.negationMode !== 'all') sp.set('neg', filters.negationMode);
		if (filters.searchQuery.trim()) sp.set('q', filters.searchQuery.trim());
		if (selectedRoot) sp.set('root', selectedRoot);
		if (activeTab !== 'overview') sp.set('tab', activeTab);

		const qs = sp.toString();
		const targetUrl = qs ? `?${qs}` : page.url.pathname;
		if (`${page.url.pathname}${page.url.search}` !== targetUrl) {
			replaceState(targetUrl, {});
		}
	});

	function toggleTheme() {
		isDark = !isDark;
		document.documentElement.classList.toggle('dark', isDark);
	}

	function handleSelectRoot(root: string) {
		selectedRoot = selectedRoot === root ? null : root;
	}

	function handleSelectIndonesianWord(word: string) {
		filters = { ...filters, searchQuery: filters.searchQuery === word ? '' : word };
	}

	function handleSelectTheme(theme: keyof QuranAggregates['revelation_comparison']['Makkiyah']) {
		filters = {
			...filters,
			theme: filters.theme === theme ? 'all' : theme
		};
	}

	function resetAllFilters() {
		filters = { ...DEFAULT_FILTERS };
		selectedRoot = null;
	}

	// Live reactive filtering & recomputation across all 6,236 verses (with aggregates fallback during initial hydration)
	const filteredVerses = $derived(filterVerses(verses, filters));
	const liveMetrics = $derived(computeLiveMetrics(filteredVerses, filters, selectedRoot));

	const activeTotalVerses = $derived(
		versesLoading ? (aggregates?.total_verses ?? 6236) : liveMetrics.totalVerses
	);
	const activeTopRoots = $derived(
		versesLoading ? (aggregates?.top_roots.slice(0, 15) ?? []) : liveMetrics.topRoots
	);
	const activeTopLemmas = $derived(
		versesLoading ? (aggregates?.top_lemmas.slice(0, 15) ?? []) : liveMetrics.topLemmas
	);
	const activeComparison = $derived(
		versesLoading && aggregates ? aggregates.revelation_comparison : liveMetrics.revelationComparison
	);
	const activeSurahCounts = $derived.by(() => {
		if (!versesLoading || !aggregates) return liveMetrics.surahCounts;
		const map = new Map<number, number>();
		for (const s of aggregates.surah_summary) {
			const total = Object.values(s.top_roots).reduce((a, b) => a + b, 0);
			if (total > 0) map.set(s.surah_number, total);
		}
		return map;
	});

	const topRoot = $derived(activeTopRoots[0] ?? null);
	const rahmatPct = $derived(
		Math.round(
			(versesLoading
				? (aggregates?.revelation_comparison.Makkiyah?.rahmat_ampunan ?? 0)
				: liveMetrics.overallExpressions.rahmat_ampunan) * 100
		)
	);
	const azabPct = $derived(
		Math.round(
			(versesLoading
				? (aggregates?.revelation_comparison.Makkiyah?.peringatan_azab ?? 0)
				: liveMetrics.overallExpressions.peringatan_azab) * 100
		)
	);
</script>

<svelte:head>
	<title>Quran Breakdown — Dashboard Analitik Korpus Al-Qur'an</title>
</svelte:head>

<div class="min-h-screen bg-background text-foreground">
	<header class="border-b bg-card/60 backdrop-blur-sm">
		<div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
			<div class="space-y-0.5">
				<div class="flex items-center gap-2">
					<BookOpen class="size-5 text-primary" />
					<h1 class="text-lg font-bold tracking-tight sm:text-xl">Quran Breakdown</h1>
					<Badge variant="secondary" class="hidden sm:inline-flex">6.236 Ayat • Live Analytics</Badge>
				</div>
				<p class="text-xs text-muted-foreground sm:text-sm">
					Eksplorasi frekuensi akar kata, ekspresi tematik, dan konkordansi ayat Al-Qur'an secara interaktif.
				</p>
			</div>

			<Button variant="outline" size="icon" onclick={toggleTheme} aria-label="Ubah tema">
				{#if isDark}
					<Sun class="size-4" />
				{:else}
					<Moon class="size-4" />
				{/if}
			</Button>
		</div>
	</header>

	<main class="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
		{#if loading}
			<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				{#each [1, 2, 3, 4] as idx (idx)}
					<Card class="h-28 animate-pulse bg-muted/40"></Card>
				{/each}
			</div>
		{:else if errorMsg}
			<Card class="border-destructive/40 bg-destructive/5">
				<CardContent class="pt-6 text-sm text-destructive">
					{errorMsg}
				</CardContent>
			</Card>
		{:else if aggregates}
			<!-- Global Filter Bar (affects KPIs, Charts, Heatmap, and Concordance) -->
			<GlobalFilterBar
				bind:filters
				surahs={aggregates.surah_summary}
				{selectedRoot}
				onResetAll={resetAllFilters}
			/>

			<!-- Live KPI Summary -->
			<section aria-labelledby="kpi-heading" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<h2 id="kpi-heading" class="sr-only">Ringkasan Statistik Korpus</h2>
				<Card>
					<CardHeader class="flex flex-row items-center justify-between pb-2">
						<CardTitle class="text-sm font-medium text-muted-foreground">Ayat Terfilter</CardTitle>
						<BookOpen class="size-4 text-primary" aria-hidden="true" />
					</CardHeader>
					<CardContent>
						<div class="text-2xl font-bold tabular-nums">{activeTotalVerses}</div>
						<p class="text-xs text-muted-foreground">
							{versesLoading
								? 'Memuat indeks 6.236 ayat...'
								: `Dari total ${verses.length} ayat (${liveMetrics.totalTokens.toLocaleString('id-ID')} kata)`}
						</p>
					</CardContent>
				</Card>

				<Card>
					<CardHeader class="flex flex-row items-center justify-between pb-2">
						<CardTitle class="text-sm font-medium text-muted-foreground">Rahmat &amp; Ampunan</CardTitle>
						<Sparkles class="size-4 text-emerald-500" />
					</CardHeader>
					<CardContent>
						<div class="text-2xl font-bold tabular-nums">{rahmatPct}%</div>
						<p class="text-xs text-muted-foreground">Rata-rata bobot pada cakupan aktif</p>
					</CardContent>
				</Card>

				<Card>
					<CardHeader class="flex flex-row items-center justify-between pb-2">
						<CardTitle class="text-sm font-medium text-muted-foreground">Peringatan &amp; Azab</CardTitle>
						<Scale class="size-4 text-amber-500" />
					</CardHeader>
					<CardContent>
						<div class="text-2xl font-bold tabular-nums">{azabPct}%</div>
						<p class="text-xs text-muted-foreground">Rata-rata bobot pada cakupan aktif</p>
					</CardContent>
				</Card>

				<Card>
					<CardHeader class="flex flex-row items-center justify-between pb-2">
						<CardTitle class="text-sm font-medium text-muted-foreground">Akar Kata Teratas</CardTitle>
						<Search class="size-4 text-primary" />
					</CardHeader>
					<CardContent>
						<div class="font-arabic text-2xl font-bold" dir="rtl">
							{topRoot?.root ?? '-'}
						</div>
						<p class="text-xs text-muted-foreground">{topRoot?.count ?? 0} kemunculan terfilter</p>
					</CardContent>
				</Card>
			</section>

			<!-- Interactive Views -->
			<Tabs.Root bind:value={activeTab} class="space-y-4">
				<Tabs.List>
					<Tabs.Trigger value="overview">Ringkasan &amp; Ekspresi</Tabs.Trigger>
					<Tabs.Trigger value="dispersion">Persebaran 114 Surat</Tabs.Trigger>
					<Tabs.Trigger value="concordance">
						Konkordansi Ayat ({filteredVerses.length})
					</Tabs.Trigger>
				</Tabs.List>

				<Tabs.Content value="overview" class="space-y-6">
					<section aria-labelledby="charts-heading" class="grid gap-6 lg:grid-cols-2">
						<h2 id="charts-heading" class="sr-only">Visualisasi Proporsi Kata dan Tema</h2>
						<RootFrequencyChart
							topRoots={activeTopRoots}
							topLemmas={activeTopLemmas}
							topIndonesianWords={liveMetrics.topIndonesianWords}
						/>
						<ExpressionComparisonChart comparison={activeComparison} />
					</section>

					<section aria-labelledby="surah-dir-heading">
						<h2 id="surah-dir-heading" class="sr-only">Daftar 114 Surat Al-Qur'an</h2>
						<SurahDirectory
							surahs={aggregates.surah_summary}
							{filteredVerses}
						/>
					</section>
				</Tabs.Content>

				<Tabs.Content value="dispersion">
					<SurahDispersionGrid
						surahs={aggregates.surah_summary}
						surahCounts={activeSurahCounts}
						{selectedRoot}
						searchQuery={filters.searchQuery}
					/>
				</Tabs.Content>

				<Tabs.Content value="concordance">
					<ConcordanceList
						verses={filteredVerses}
						totalCorpusCount={verses.length}
						{selectedRoot}
						searchQuery={filters.searchQuery}
						onClearRoot={() => (selectedRoot = null)}
					/>
				</Tabs.Content>
			</Tabs.Root>
		{/if}

		<!-- Methodology & Attribution -->
		<footer class="rounded-lg border bg-muted/30 p-4 text-xs text-muted-foreground">
			<div class="flex items-start gap-2">
				<Info class="mt-0.5 size-4 shrink-0 text-primary" />
				<p class="leading-relaxed">
					<strong>Catatan Metodologi &amp; Sumber:</strong> Teks Uthmani bersumber dari
					<a href="https://tanzil.net" target="_blank" rel="noopener noreferrer" class="underline hover:text-foreground">Tanzil.net</a>
					(CC BY 3.0, teks suci tidak dimodifikasi). Anotasi akar kata &amp; lemma mengikuti standar
					<a href="https://corpus.quran.com" target="_blank" rel="noopener noreferrer" class="underline hover:text-foreground">Quranic Arabic Corpus</a> /
					<a href="https://qul.tarteel.ai" target="_blank" rel="noopener noreferrer" class="underline hover:text-foreground">QUL</a>.
					Statistik menghitung ulang secara langsung (<em>live</em>) dari 6.236 ayat bernomor sesuai filter yang dipilih.
				</p>
			</div>
		</footer>
	</main>
</div>
