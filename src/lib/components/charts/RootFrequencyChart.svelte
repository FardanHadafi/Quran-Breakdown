<script lang="ts">
	import { PieChart as PieChartIcon } from '@lucide/svelte';
	import { PieChart } from 'layerchart';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';

	interface Props {
		topRoots: Array<{ root: string; count: number }>;
		topLemmas: Array<{ lemma: string; count: number }>;
		topIndonesianWords: Array<{ word: string; count: number }>;
	}

	let {
		topRoots,
		topLemmas,
		topIndonesianWords
	}: Props = $props();

	let mode = $state<'roots' | 'lemmas' | 'id'>('roots');

	const PALETTE = [
		'#10b981', '#0ea5e9', '#8b5cf6', '#f59e0b', '#ec4899',
		'#14b8a6', '#6366f1', '#f97316', '#84cc16', '#06b6d4'
	];

	const chartData = $derived.by(() => {
		const raw =
			mode === 'roots'
				? topRoots.slice(0, 8).map((item) => ({ label: item.root, value: item.count }))
				: mode === 'lemmas'
					? topLemmas.slice(0, 8).map((item) => ({ label: item.lemma, value: item.count }))
					: topIndonesianWords.slice(0, 8).map((item) => ({ label: item.word, value: item.count }));

		return raw.map((item, idx) => ({
			key: item.label,
			label: item.label,
			value: item.value,
			color: PALETTE[idx % PALETTE.length]
		}));
	});
</script>

<Card class="flex flex-col">
	<CardHeader class="flex flex-row items-start justify-between gap-4 pb-2">
		<div>
			<CardTitle class="flex items-center gap-2 text-base">
				<PieChartIcon class="size-4 text-primary" />
				Proporsi {mode === 'roots' ? 'Akar Kata (Root)' : mode === 'lemmas' ? 'Kata Dasar (Lemma)' : 'Kata Terjemahan (ID)'}
			</CardTitle>
			<CardDescription>
				Proporsi 8 {mode === 'roots' ? 'akar kata' : mode === 'lemmas' ? 'kata dasar' : 'kata terjemahan'} teratas berdasarkan filter aktif.
			</CardDescription>
		</div>
		<div class="flex rounded-lg border bg-muted/40 p-0.5 text-xs">
			<button
				type="button"
				onclick={() => (mode = 'roots')}
				class="rounded-md px-2.5 py-1 font-medium transition-colors {mode === 'roots'
					? 'bg-background text-foreground shadow-xs'
					: 'text-muted-foreground hover:text-foreground'}"
			>
				Roots
			</button>
			<button
				type="button"
				onclick={() => (mode = 'lemmas')}
				class="rounded-md px-2.5 py-1 font-medium transition-colors {mode === 'lemmas'
					? 'bg-background text-foreground shadow-xs'
					: 'text-muted-foreground hover:text-foreground'}"
			>
				Lemmas
			</button>
			<button
				type="button"
				onclick={() => (mode = 'id')}
				class="rounded-md px-2.5 py-1 font-medium transition-colors {mode === 'id'
					? 'bg-background text-foreground shadow-xs'
					: 'text-muted-foreground hover:text-foreground'}"
			>
				Kata ID
			</button>
		</div>
	</CardHeader>

	<CardContent class="space-y-2">
		{#if chartData.length === 0}
			<p class="py-16 text-center text-sm text-muted-foreground">
				Tidak ada kata yang cocok dengan filter saat ini.
			</p>
		{:else}
			<div class="h-[300px] w-full overflow-hidden sm:h-[340px]">
				<PieChart
					data={chartData}
					key="key"
					label="label"
					value="value"
					c="color"
					cRange={chartData.map((d) => d.color)}
					padding={{ top: 20, bottom: 20, left: 48, right: 48 }}
					padAngle={0.015}
					cornerRadius={4}
					labels={{
						placement: 'callout',
						value: (d: { label: string; value: number }) => `${d.label} (${d.value})`
					}}
				/>
			</div>
		{/if}
	</CardContent>
</Card>
