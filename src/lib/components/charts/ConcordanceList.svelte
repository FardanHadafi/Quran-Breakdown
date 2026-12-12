<script lang="ts">
	import { ArrowUpRight, X } from '@lucide/svelte';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { QuranVerse } from '#lib/types/quran.js';

	interface Props {
		verses: QuranVerse[];
		totalCorpusCount: number;
		selectedRoot: string | null;
		searchQuery: string;
		onClearRoot: () => void;
	}

	let { verses, totalCorpusCount, selectedRoot, searchQuery, onClearRoot }: Props = $props();

	let visibleLimit = $state(50);

	$effect(() => {
		verses;
		selectedRoot;
		visibleLimit = 50;
	});

	const displayVerses = $derived(
		selectedRoot
			? verses.filter((v) => v.tokens.some((t) => t.root === selectedRoot))
			: verses
	);

	function getActiveBadges(v: QuranVerse): Array<{ label: string; score: number }> {
		const labels: Record<string, string> = {
			rahmat_ampunan: 'Rahmat',
			peringatan_azab: 'Azab',
			tauhid_akidah: 'Tauhid',
			hukum_syariat: 'Hukum',
			kisah_sejarah: 'Kisah',
			hari_akhir: 'Akhirat',
			alam_kauniyah: 'Kauniyah',
			akhlak_sosial: 'Akhlak',
			ilmu_akal: 'Ilmu & Akal'
		};
		return Object.entries(v.expression_scores)
			.filter(([, score]) => score >= 0.35)
			.sort((a, b) => b[1] - a[1])
			.slice(0, 3)
			.map(([key, score]) => ({ label: labels[key] ?? key, score }));
	}

	const uslubLabels: Record<string, string> = {
		doa: 'Doa',
		amtsal: 'Amtsal',
		qul: 'Qul',
		qasam: 'Qasam'
	};
</script>

<Card>
	<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-3 pb-4">
		<div>
			<CardTitle class="text-base">Konkordansi Ayat (KWIC — Keyword in Context)</CardTitle>
			<CardDescription>
				Menampilkan {displayVerses.length} dari {totalCorpusCount} ayat sesuai filter aktif.
			</CardDescription>
		</div>

		{#if selectedRoot}
			<Button variant="outline" size="sm" onclick={onClearRoot} class="gap-1.5 text-xs">
				<span>Akar: <span class="font-arabic" dir="rtl">{selectedRoot}</span></span>
				<X class="size-3.5" />
			</Button>
		{/if}
	</CardHeader>

	<CardContent class="space-y-3">
		{#if displayVerses.length === 0}
			<div class="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
				Tidak ada ayat yang cocok dengan kombinasi filter saat ini.
			</div>
		{:else}
			{#each displayVerses.slice(0, visibleLimit) as verse (verse.id)}
				<a
					href="/ayat/{verse.surah_number}/{verse.ayah_number}"
					class="group block space-y-2.5 rounded-lg border p-4 transition-colors hover:border-primary/40 hover:bg-muted/25"
				>
					<div class="flex flex-wrap items-center justify-between gap-2">
						<div class="flex items-center gap-2">
							<Badge variant="outline" class="font-semibold">
								QS. {verse.surah_name} ({verse.surah_number}:{verse.ayah_number})
							</Badge>
							<Badge variant="secondary" class="text-[11px]">
								{verse.revelation_type} • Juz {verse.juz}
							</Badge>
						</div>
						<div class="flex flex-wrap gap-1.5">
							{#each verse.uslub ?? [] as u (u)}
								<Badge variant="default" class="text-[11px]">
									{uslubLabels[u] ?? u}
								</Badge>
							{/each}
							{#each getActiveBadges(verse) as tag (tag.label)}
								<Badge variant="outline" class="text-[11px]">
									{tag.label} ({Math.round(tag.score * 100)}%)
								</Badge>
							{/each}
						</div>
					</div>

					<p class="font-arabic text-right text-2xl leading-loose tracking-normal" dir="rtl">
						{#if selectedRoot && verse.tokens.length > 0}
							{#each verse.tokens as tok, idx (idx)}
								<span
									class={tok.root === selectedRoot
										? 'rounded bg-amber-300/60 px-1 text-foreground dark:bg-amber-500/35'
										: ''}
								>
									{tok.word}
								</span>{' '}
							{/each}
						{:else}
							{verse.text_uthmani}
						{/if}
					</p>

					<div class="flex items-center justify-between gap-2 pt-1">
						<p class="text-sm leading-relaxed text-muted-foreground">
							{#if searchQuery.trim() && verse.translation_id.toLowerCase().includes(searchQuery.trim().toLowerCase())}
								{@const q = searchQuery.trim()}
								{@const parts = verse.translation_id.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'))}
								{#each parts as part, i (i)}
									{#if part.toLowerCase() === q.toLowerCase()}
										<mark class="rounded bg-amber-300/50 px-0.5 text-foreground dark:bg-amber-500/35">{part}</mark>
									{:else}
										{part}
									{/if}
								{/each}
							{:else}
								{verse.translation_id}
							{/if}
						</p>
						<span class="flex shrink-0 items-center gap-1 text-xs font-medium text-primary opacity-75 transition-opacity group-hover:opacity-100">
							Detail
							<ArrowUpRight class="size-3.5" />
						</span>
					</div>
				</a>
			{/each}

			{#if displayVerses.length > visibleLimit}
				<div class="flex justify-center pt-2">
					<Button variant="outline" onclick={() => (visibleLimit += 50)}>
						Tampilkan 50 ayat lagi ({displayVerses.length - visibleLimit} tersisa)
					</Button>
				</div>
			{/if}
		{/if}
	</CardContent>
</Card>
