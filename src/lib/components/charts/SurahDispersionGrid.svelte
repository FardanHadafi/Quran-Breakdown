<script lang="ts">
	import { Grid3x3 } from '@lucide/svelte';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import type { QuranAggregates } from '#lib/types/quran.js';

	interface Props {
		surahs: QuranAggregates['surah_summary'];
		surahCounts: Map<number, number>;
		selectedRoot: string | null;
		searchQuery: string;
	}

	let { surahs, surahCounts, selectedRoot, searchQuery }: Props = $props();

	const maxDensity = $derived(Math.max(...Array.from(surahCounts.values()), 1));

	function getHeatClass(count: number): string {
		if (count === 0) return 'bg-muted/40 text-muted-foreground opacity-65';
		const ratio = count / maxDensity;
		if (ratio >= 0.75) return 'bg-emerald-600 text-white';
		if (ratio >= 0.45) return 'bg-emerald-500/80 text-white';
		if (ratio >= 0.2) return 'bg-emerald-500/40 text-foreground';
		return 'bg-emerald-500/20 text-foreground';
	}
</script>

<Card>
	<CardHeader class="flex flex-row items-start justify-between gap-4 pb-3">
		<div>
			<CardTitle class="flex items-center gap-2 text-base">
				<Grid3x3 class="size-4 text-primary" />
				Peta Persebaran 114 Surat (Dispersion Heatmap)
			</CardTitle>
			<CardDescription>
				{#if selectedRoot}
					Kepadatan akar kata <span class="font-arabic font-semibold" dir="rtl">{selectedRoot}</span> sesuai filter aktif.
				{:else if searchQuery.trim()}
					Persebaran kecocokan kata "{searchQuery.trim()}" di seluruh 114 surat.
				{:else}
					Total kepadatan kata/token sesuai filter aktif. Klik surat untuk membedah ayatnya.
				{/if}
			</CardDescription>
		</div>
		{#if selectedRoot}
			<Badge variant="outline" class="font-arabic text-sm" dir="rtl">{selectedRoot}</Badge>
		{:else if searchQuery.trim()}
			<Badge variant="outline">"{searchQuery.trim()}"</Badge>
		{/if}
	</CardHeader>

	<CardContent>
		<div class="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
			{#each surahs as surah (surah.surah_number)}
				{@const count = surahCounts.get(surah.surah_number) ?? 0}
				<a
					href="/surat/{surah.surah_number}"
					class="flex flex-col justify-between rounded-lg border p-2.5 text-left transition-transform hover:-translate-y-0.5 {getHeatClass(
						count
					)}"
					title="QS. {surah.surah_name} ({surah.revelation_type}): {count}"
				>
					<div class="flex items-center justify-between text-[11px] opacity-80">
						<span>#{surah.surah_number}</span>
						<span>{surah.revelation_type === 'Makkiyah' ? 'Mk' : 'Md'}</span>
					</div>
					<p class="mt-1 truncate text-xs font-semibold">{surah.surah_name}</p>
					<p class="mt-1 text-right text-xs font-bold tabular-nums">{count}</p>
				</a>
			{/each}
		</div>
	</CardContent>
</Card>
