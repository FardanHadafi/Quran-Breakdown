<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		ArrowLeft,
		ArrowRight,
		BookOpen,
		Hash,
		Layers,
		PieChart as PieChartIcon,
		Sparkles
	} from '@lucide/svelte';
	import { PieChart } from 'layerchart';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		POS_LABELS,
		THEME_LABELS,
		computeVerseDetailAnalytics
	} from '#lib/analytics/quran-engine.js';
	import { getVerses } from '#lib/data/quran-cache.js';
	import type { ExpressionScores, QuranVerse } from '#lib/types/quran.js';

	let allVerses = $state<QuranVerse[]>([]);
	let loading = $state(true);
	let errorMsg = $state<string | null>(null);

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
	const ayahParam = $derived(Number(page.params.ayah));

	const verseIndex = $derived(
		allVerses.findIndex((v) => v.surah_number === surahParam && v.ayah_number === ayahParam)
	);
	const verse = $derived(verseIndex >= 0 ? allVerses[verseIndex] : null);
	const prevVerse = $derived(verseIndex > 0 ? allVerses[verseIndex - 1] : null);
	const nextVerse = $derived(
		verseIndex >= 0 && verseIndex < allVerses.length - 1 ? allVerses[verseIndex + 1] : null
	);

	const analytics = $derived(verse ? computeVerseDetailAnalytics(verse, allVerses) : null);

	const expressionPieData = $derived.by(() => {
		if (!verse) return [];
		return (Object.entries(verse.expression_scores) as Array<[keyof ExpressionScores, number]>)
			.map(([key, score]) => ({
				key,
				label: THEME_LABELS[key]?.label ?? key,
				value: Math.round(score * 100),
				color: THEME_LABELS[key]?.color ?? '#10b981'
			}))
			.filter((item) => item.value > 0)
			.sort((a, b) => b.value - a.value);
	});

	const uslubLabels: Record<string, string> = {
		doa: 'Ayat Doa (Munajat)',
		amtsal: 'Perumpamaan (Amtsal)',
		qul: 'Perintah "Qul"',
		qasam: 'Sumpah Ilahi (Qasam)'
	};
	function goBack() {
		if (window.history.length > 1) {
			window.history.back();
		} else {
			goto('/');
		}
	}
</script>

<svelte:head>
	<title>
		{verse
			? `QS. ${verse.surah_name} (${verse.surah_number}:${verse.ayah_number}) — Analitik Ayat`
			: 'Analitik Ayat — Quran Breakdown'}
	</title>
</svelte:head>

<div class="min-h-screen bg-background text-foreground">
	<header class="border-b bg-card/60 backdrop-blur-sm">
		<div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
			<div class="flex flex-wrap items-center gap-2">
				<Button variant="outline" size="sm" onclick={goBack}>
					<ArrowLeft class="mr-1.5 size-4" />
					Kembali
				</Button>
				{#if verse}
					<Button
						variant="ghost"
						size="sm"
						href="/surat/{verse.surah_number}"
						class="hidden sm:inline-flex"
					>
						Semua Ayat {verse.surah_name}
					</Button>
				{/if}
				{#if verse}
					<div>
						<h1 class="text-base font-bold sm:text-lg">
							QS. {verse.surah_name} ({verse.surah_number}:{verse.ayah_number})
						</h1>
						<p class="text-xs text-muted-foreground">
							{verse.revelation_type} • Juz {verse.juz} • Ayat ke-{verse.id} dari {allVerses.length}
						</p>
					</div>
				{/if}
			</div>

			{#if verse}
				<div class="flex items-center gap-2">
					{#if prevVerse}
						<Button
							variant="outline"
							size="sm"
							href="/ayat/{prevVerse.surah_number}/{prevVerse.ayah_number}"
						>
							<ArrowLeft class="mr-1 size-3.5" />
							{prevVerse.surah_number}:{prevVerse.ayah_number}
						</Button>
					{/if}
					{#if nextVerse}
						<Button
							variant="outline"
							size="sm"
							href="/ayat/{nextVerse.surah_number}/{nextVerse.ayah_number}"
						>
							{nextVerse.surah_number}:{nextVerse.ayah_number}
							<ArrowRight class="ml-1 size-3.5" />
						</Button>
					{/if}
				</div>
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
		{:else if !verse || !analytics}
			<Card>
				<CardContent class="space-y-3 pt-6 text-center">
					<p class="text-sm text-muted-foreground">
						Ayat {surahParam}:{ayahParam} tidak ditemukan dalam korpus.
					</p>
					<Button variant="outline" href="/">Kembali ke Dashboard</Button>
				</CardContent>
			</Card>
		{:else}
			<!-- Full Verse Display -->
			<Card>
				<CardHeader class="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
					<div class="flex flex-wrap items-center gap-2">
						<Badge variant="outline">QS. {verse.surah_name} {verse.surah_number}:{verse.ayah_number}</Badge>
						<Badge variant="secondary">{verse.revelation_type}</Badge>
						<Badge variant="secondary">Juz {verse.juz}</Badge>
						<Badge variant={analytics.hasNegation ? 'destructive' : 'outline'} class="text-[11px]">
							{analytics.hasNegation ? 'Mengandung Negasi Arab' : 'Tanpa Negasi'}
						</Badge>
					</div>

					<div class="flex flex-wrap gap-1.5">
						{#each verse.uslub ?? [] as u (u)}
							<Badge variant="default">{uslubLabels[u] ?? u}</Badge>
						{/each}
					</div>
				</CardHeader>

				<CardContent class="space-y-4">
					<p class="font-arabic text-right text-3xl leading-[2.2] sm:text-4xl" dir="rtl">
						{verse.text_uthmani}
					</p>

					<div class="space-y-2 border-t pt-4">
						<p class="text-base leading-relaxed text-foreground">
							{verse.translation_id}
						</p>
						<p class="font-arabic text-right text-sm text-muted-foreground" dir="rtl">
							Teks ternormalisasi: {verse.text_normalized}
						</p>
					</div>
				</CardContent>
			</Card>

			<!-- Verse KPIs -->
			<section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<Card>
					<CardHeader class="flex flex-row items-center justify-between pb-2">
						<CardTitle class="text-sm font-medium text-muted-foreground">Jumlah Kata/Token</CardTitle>
						<BookOpen class="size-4 text-primary" />
					</CardHeader>
					<CardContent>
						<div class="text-2xl font-bold tabular-nums">{verse.tokens.length}</div>
						<p class="text-xs text-muted-foreground">Token morfologi teranotasi</p>
					</CardContent>
				</Card>

				<Card>
					<CardHeader class="flex flex-row items-center justify-between pb-2">
						<CardTitle class="text-sm font-medium text-muted-foreground">Akar Kata Unik</CardTitle>
						<Hash class="size-4 text-emerald-500" />
					</CardHeader>
					<CardContent>
						<div class="text-2xl font-bold tabular-nums">{analytics.uniqueRoots.length}</div>
						<p class="text-xs text-muted-foreground">Akar kata berbeda pada ayat ini</p>
					</CardContent>
				</Card>

				<Card>
					<CardHeader class="flex flex-row items-center justify-between pb-2">
						<CardTitle class="text-sm font-medium text-muted-foreground">Tema Dominan</CardTitle>
						<Sparkles class="size-4 text-amber-500" />
					</CardHeader>
					<CardContent>
						<div class="text-base font-bold">
							{expressionPieData[0]?.label ?? 'Netral / Umum'}
						</div>
						<p class="text-xs text-muted-foreground">
							{expressionPieData[0] ? `Bobot skor ${expressionPieData[0].value}%` : 'Tidak ada skor tema > 0%'}
						</p>
					</CardContent>
				</Card>

				<Card>
					<CardHeader class="flex flex-row items-center justify-between pb-2">
						<CardTitle class="text-sm font-medium text-muted-foreground">Kelas Kata Terbanyak</CardTitle>
						<Layers class="size-4 text-sky-500" />
					</CardHeader>
					<CardContent>
						<div class="text-base font-bold">
							{analytics.posBreakdown[0]?.label ?? '-'}
						</div>
						<p class="text-xs text-muted-foreground">
							{analytics.posBreakdown[0]?.count ?? 0} kemunculan di ayat ini
						</p>
					</CardContent>
				</Card>
			</section>

			<!-- Charts: Expression Profile PieChart & POS Distribution -->
			<section class="grid gap-6 lg:grid-cols-2">
				<Card>
					<CardHeader class="pb-3">
						<CardTitle class="flex items-center gap-2 text-base">
							<PieChartIcon class="size-4 text-primary" />
							Profil Skor Ekspresi Ayat Ini
						</CardTitle>
						<CardDescription>
							Distribusi tema kandungan yang terdeteksi pada ayat {verse.surah_number}:{verse.ayah_number}.
						</CardDescription>
					</CardHeader>
					<CardContent class="space-y-4">
						{#if expressionPieData.length === 0}
							<p class="py-12 text-center text-sm text-muted-foreground">
								Ayat ini bersifat umum/struktural dan tidak menonjol pada 9 tema leksikon.
							</p>
						{:else}
							<div class="h-[280px] w-full">
								<PieChart
									data={expressionPieData}
									key="key"
									label="label"
									value="value"
									c="color"
									cRange={expressionPieData.map((d) => d.color)}
									padding={{ top: 20, bottom: 20, left: 64, right: 64 }}
									padAngle={0.02}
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

				<Card>
					<CardHeader class="pb-3">
						<CardTitle class="text-base">Komposisi Kelas Kata (Part of Speech)</CardTitle>
						<CardDescription>
							Struktur gramatikal kata-kata penyusun ayat ini.
						</CardDescription>
					</CardHeader>
					<CardContent class="space-y-3">
						{#each analytics.posBreakdown as item (item.pos)}
							{@const pct = Math.round((item.count / Math.max(verse.tokens.length, 1)) * 100)}
							<div class="space-y-1">
								<div class="flex items-center justify-between text-xs">
									<span class="font-medium">{item.label} ({item.pos})</span>
									<span class="tabular-nums text-muted-foreground">{item.count} kata ({pct}%)</span>
								</div>
								<div class="h-2.5 w-full overflow-hidden rounded-full bg-muted">
									<div class="h-full rounded-full bg-primary transition-all" style="width: {pct}%"></div>
								</div>
							</div>
						{/each}
					</CardContent>
				</Card>
			</section>

			<!-- Word-by-Word Morphology Breakdown -->
			<Card>
				<CardHeader class="pb-3">
					<CardTitle class="text-base">Bedah Morfologi Kata-per-Kata</CardTitle>
					<CardDescription>
						Setiap kata beserta kata dasar (<em>lemma</em>), akar kata (<em>root</em>), kelas kata, dan total kemunculan akarnya di seluruh 6.236 ayat.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div class="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4" dir="rtl">
						{#each verse.tokens as tok, idx (idx)}
							{@const globalCount = tok.root ? (analytics.globalRootCounts.get(tok.root) ?? 0) : 0}
							<div class="flex flex-col justify-between rounded-lg border bg-muted/20 p-3 text-right" dir="ltr">
								<div class="flex items-start justify-between gap-2">
									<Badge variant="outline" class="text-[10px]">#{idx + 1} • {tok.pos || '-'}</Badge>
									<span class="font-arabic text-2xl font-bold" dir="rtl">{tok.word}</span>
								</div>

								<div class="mt-3 space-y-1 border-t pt-2 text-xs">
									<div class="flex items-center justify-between">
										<span class="text-muted-foreground">Lemma:</span>
										<span class="font-arabic text-sm font-medium" dir="rtl">{tok.lemma || '-'}</span>
									</div>
									<div class="flex items-center justify-between">
										<span class="text-muted-foreground">Akar:</span>
										<span class="font-arabic text-sm font-semibold text-primary" dir="rtl">
											{tok.root || '-'}
										</span>
									</div>
									<div class="flex items-center justify-between">
										<span class="text-muted-foreground">Kelas:</span>
										<span class="truncate pl-2">{POS_LABELS[tok.pos] ?? (tok.pos || '-')}</span>
									</div>
									{#if tok.root}
										<div class="flex items-center justify-between">
											<span class="text-muted-foreground">Di Al-Qur'an:</span>
											<Badge variant="secondary" class="px-1.5 py-0 text-[10px] tabular-nums">
												{globalCount}x
											</Badge>
										</div>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				</CardContent>
			</Card>

			<!-- Related Verses Sharing Roots -->
			{#if analytics.relatedVerses.length > 0}
				<Card>
					<CardHeader class="pb-3">
						<CardTitle class="text-base">Ayat Terkait dengan Akar Kata Serupa</CardTitle>
						<CardDescription>
							Ayat lain yang paling banyak berbagi akar kata yang sama dengan ayat ini. Klik untuk membuka analitiknya.
						</CardDescription>
					</CardHeader>
					<CardContent class="space-y-3">
						{#each analytics.relatedVerses as rel (rel.verse.id)}
							<a
								href="/ayat/{rel.verse.surah_number}/{rel.verse.ayah_number}"
								class="block space-y-2 rounded-lg border p-3.5 transition-colors hover:border-primary/40 hover:bg-muted/30"
							>
								<div class="flex flex-wrap items-center justify-between gap-2">
									<Badge variant="outline">
										QS. {rel.verse.surah_name} ({rel.verse.surah_number}:{rel.verse.ayah_number})
									</Badge>
									<div class="flex flex-wrap items-center gap-1">
										<span class="text-[11px] text-muted-foreground">{rel.score} akar sama:</span>
										{#each rel.sharedRoots.slice(0, 4) as r (r)}
											<Badge variant="secondary" class="font-arabic text-xs" dir="rtl">{r}</Badge>
										{/each}
									</div>
								</div>
								<p class="font-arabic text-right text-xl leading-loose" dir="rtl">
									{rel.verse.text_uthmani}
								</p>
								<p class="text-xs text-muted-foreground">{rel.verse.translation_id}</p>
							</a>
						{/each}
					</CardContent>
				</Card>
			{/if}
		{/if}
	</main>
</div>
