<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		ArrowLeft,
		ArrowRight,
		BookOpen,
		Hash,
		PieChart as PieChartIcon,
		Search,
		Sparkles
	} from '@lucide/svelte';
	import { PieChart } from 'layerchart';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import RootFrequencyChart from '#lib/components/charts/RootFrequencyChart.svelte';
	import ConcordanceList from '#lib/components/charts/ConcordanceList.svelte';
	import {
		DEFAULT_FILTERS,
		THEME_LABELS,
		computeLiveMetrics,
		filterVerses,
		type QuranFilters
	} from '#lib/analytics/quran-engine.js';
	import { getVerses } from '#lib/data/quran-cache.js';
	import type { ExpressionScores, QuranVerse } from '#lib/types/quran.js';

	let allVerses = $state<QuranVerse[]>([]);
	let loading = $state(true);
	let errorMsg = $state<string | null>(null);

	let selectedRoot = $state<string | null>(null);
	let selectedTheme = $state<keyof ExpressionScores | 'all'>('all');
	let surahSearchQuery = $state('');

	onMount(async () => {
		try {
			allVerses = await getVerses();
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Terjadi kesalahan.';
		} finally {
			loading = false;
		}
	});

	const surahParam = $derived(Number(page.params.surah));

	$effect(() => {
		surahParam;
		selectedRoot = null;
		selectedTheme = 'all';
		surahSearchQuery = '';
	});

	const surahVerses = $derived(
		allVerses.filter((v) => v.surah_number === surahParam)
	);

	const surahMeta = $derived(surahVerses[0] ?? null);

	const juzRange = $derived.by(() => {
		if (surahVerses.length === 0) return '-';
		const first = surahVerses[0].juz;
		const last = surahVerses[surahVerses.length - 1].juz;
		return first === last ? `Juz ${first}` : `Juz ${first}–${last}`;
	});

	const localFilters = $derived<QuranFilters>({
		...DEFAULT_FILTERS,
		surah: surahParam,
		theme: selectedTheme,
		searchQuery: surahSearchQuery
	});

	const filteredSurahVerses = $derived(filterVerses(surahVerses, localFilters));
	const metrics = $derived(computeLiveMetrics(filteredSurahVerses, localFilters, selectedRoot));

	const themePieData = $derived.by(() => {
		return (Object.entries(metrics.overallExpressions) as Array<[keyof ExpressionScores, number]>)
			.map(([key, score]) => ({
				key,
				label: THEME_LABELS[key]?.label ?? key,
				value: Math.round(score * 1000) / 10,
				color: THEME_LABELS[key]?.color ?? '#10b981'
			}))
			.filter((d) => d.value > 0)
			.sort((a, b) => b.value - a.value);
	});

	const uniqueRootsCount = $derived.by(() => {
		const set = new Set<string>();
		for (const v of surahVerses) {
			for (const t of v.tokens) {
				if (t.root) set.add(t.root);
			}
		}
		return set.size;
	});

	function goBackToDashboard() {
		if (window.history.length > 1) {
			window.history.back();
		} else {
			goto('/');
		}
	}
</script>

<svelte:head>
	<title>
		{surahMeta
			? `QS. ${surahMeta.surah_name} (${surahParam}) — Analitik Surat`
			: 'Analitik Surat — Quran Breakdown'}
	</title>
</svelte:head>

<div class="min-h-screen bg-background text-foreground">
	<header class="border-b bg-card/60 backdrop-blur-sm">
		<div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
			<div class="flex flex-wrap items-center gap-3">
				<Button variant="outline" size="sm" onclick={goBackToDashboard}>
					<ArrowLeft class="mr-1.5 size-4" />
					Dashboard
				</Button>
				{#if surahMeta}
					<div>
						<div class="flex items-center gap-2">
							<h1 class="text-base font-bold sm:text-lg">
								QS. {surahMeta.surah_name} (#{surahParam})
							</h1>
							<Badge variant="secondary">{surahMeta.revelation_type}</Badge>
							<Badge variant="outline">{juzRange}</Badge>
						</div>
						<p class="text-xs text-muted-foreground">
							Analitik lengkap surat dan daftar seluruh {surahVerses.length} ayatnya.
						</p>
					</div>
				{/if}
			</div>

			{#if surahMeta}
				<nav aria-label="Navigasi surat" class="flex items-center gap-2">
					{#if surahParam > 1}
						<Button variant="outline" size="sm" href="/surat/{surahParam - 1}">
							<ArrowLeft class="mr-1 size-3.5" />
							Surat #{surahParam - 1}
						</Button>
					{/if}
					{#if surahParam < 114}
						<Button variant="outline" size="sm" href="/surat/{surahParam + 1}">
							Surat #{surahParam + 1}
							<ArrowRight class="ml-1 size-3.5" />
						</Button>
					{/if}
				</nav>
			{/if}
		</div>
	</header>

	<main class="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
		{#if loading}
			<Card class="h-48 animate-pulse bg-muted/40"></Card>
		{:else if errorMsg}
			<Card class="border-destructive/40 bg-destructive/5">
				<CardContent class="pt-6 text-sm text-destructive">{errorMsg}</CardContent>
			</Card>
		{:else if !surahMeta}
			<Card>
				<CardContent class="space-y-3 pt-6 text-center">
					<p class="text-sm text-muted-foreground">Surat #{surahParam} tidak ditemukan.</p>
					<Button variant="outline" href="/">Kembali ke Dashboard</Button>
				</CardContent>
			</Card>
		{:else}
			<!-- Top Section: Complete Surah Analytics -->
			<section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<Card>
					<CardHeader class="flex flex-row items-center justify-between pb-2">
						<CardTitle class="text-sm font-medium text-muted-foreground">Jumlah Ayat</CardTitle>
						<BookOpen class="size-4 text-primary" />
					</CardHeader>
					<CardContent>
						<div class="text-2xl font-bold tabular-nums">{surahVerses.length}</div>
						<p class="text-xs text-muted-foreground">{metrics.totalTokens.toLocaleString('id-ID')} kata/token</p>
					</CardContent>
				</Card>

				<Card>
					<CardHeader class="flex flex-row items-center justify-between pb-2">
						<CardTitle class="text-sm font-medium text-muted-foreground">Akar Kata Unik</CardTitle>
						<Hash class="size-4 text-emerald-500" />
					</CardHeader>
					<CardContent>
						<div class="text-2xl font-bold tabular-nums">{uniqueRootsCount}</div>
						<p class="text-xs text-muted-foreground">Variasi akar kata di surat ini</p>
					</CardContent>
				</Card>

				<Card>
					<CardHeader class="flex flex-row items-center justify-between pb-2">
						<CardTitle class="text-sm font-medium text-muted-foreground">Tema Dominan</CardTitle>
						<Sparkles class="size-4 text-amber-500" />
					</CardHeader>
					<CardContent>
						<div class="text-base font-bold">{themePieData[0]?.label ?? '-'}</div>
						<p class="text-xs text-muted-foreground">
							{themePieData[0] ? `Rata-rata bobot ${themePieData[0].value}%` : '-'}
						</p>
					</CardContent>
				</Card>

				<Card>
					<CardHeader class="flex flex-row items-center justify-between pb-2">
						<CardTitle class="text-sm font-medium text-muted-foreground">Akar Kata Teratas</CardTitle>
						<Search class="size-4 text-primary" />
					</CardHeader>
					<CardContent>
						<div class="font-arabic text-2xl font-bold" dir="rtl">
							{metrics.topRoots[0]?.root ?? '-'}
						</div>
						<p class="text-xs text-muted-foreground">{metrics.topRoots[0]?.count ?? 0} kemunculan</p>
					</CardContent>
				</Card>
			</section>

			<!-- Pie Charts for this Surah -->
			<section class="grid gap-6 lg:grid-cols-2">
				<RootFrequencyChart
					topRoots={metrics.topRoots}
					topLemmas={metrics.topLemmas}
					topIndonesianWords={metrics.topIndonesianWords}
				/>

				<Card class="flex flex-col">
					<CardHeader class="pb-2">
						<CardTitle class="flex items-center gap-2 text-base">
							<PieChartIcon class="size-4 text-primary" />
							Proporsi 9 Tema di {surahMeta.surah_name}
						</CardTitle>
						<CardDescription>
							Distribusi tema kandungan rata-rata (%) pada seluruh ayat surat ini.
						</CardDescription>
					</CardHeader>
					<CardContent class="space-y-2">
						{#if themePieData.length === 0}
							<p class="py-16 text-center text-sm text-muted-foreground">
								Tidak ada data tema untuk ditampilkan.
							</p>
						{:else}
							<div class="h-[340px] w-full">
								<PieChart
									data={themePieData}
									key="key"
									label="label"
									value="value"
									c="color"
									cRange={themePieData.map((d) => d.color)}
									padding={{ top: 24, bottom: 24, left: 72, right: 72 }}
									padAngle={0.015}
									cornerRadius={4}
									labels={{
										placement: 'callout',
										value: (d: { label: string; value: number }) => `${d.label} (${d.value}%)`
									}}
								/>
							</div>
						{/if}
					</CardContent>
				</Card>
			</section>

			<!-- Bottom Section: All Verses of This Surah -->
			<section class="space-y-3">
				<div class="relative max-w-md">
					<Search class="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
					<Input
						bind:value={surahSearchQuery}
						aria-label="Cari kata di dalam surat {surahMeta.surah_name}"
						placeholder="Cari kata di dalam surat {surahMeta.surah_name}..."
						class="pl-8"
					/>
				</div>

				<ConcordanceList
					verses={filteredSurahVerses}
					totalCorpusCount={surahVerses.length}
					{selectedRoot}
					searchQuery={surahSearchQuery}
					onClearRoot={() => (selectedRoot = null)}
				/>
			</section>
		{/if}
	</main>
</div>
