<script lang="ts">
	import { PieChart as PieChartIcon } from '@lucide/svelte';
	import { PieChart } from 'layerchart';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import type { ExpressionScores, RevelationType } from '#lib/types/quran.js';

	interface Props {
		comparison: Record<RevelationType, ExpressionScores>;
	}

	let { comparison }: Props = $props();
	let selectedPhase = $state<RevelationType>('Makkiyah');

	const dimensions: Array<{
		key: keyof ExpressionScores;
		label: string;
		shortLabel: string;
		color: string;
	}> = [
		{ key: 'rahmat_ampunan', label: 'Rahmat & Pengampunan', shortLabel: 'Rahmat', color: '#10b981' },
		{ key: 'peringatan_azab', label: 'Peringatan & Azab', shortLabel: 'Azab', color: '#f59e0b' },
		{ key: 'tauhid_akidah', label: 'Tauhid & Keimanan', shortLabel: 'Tauhid', color: '#0ea5e9' },
		{ key: 'hukum_syariat', label: 'Hukum & Syariat', shortLabel: 'Hukum', color: '#8b5cf6' },
		{ key: 'kisah_sejarah', label: 'Kisah & Sejarah', shortLabel: 'Kisah', color: '#ec4899' },
		{ key: 'hari_akhir', label: 'Hari Akhir', shortLabel: 'Akhirat', color: '#ef4444' },
		{ key: 'alam_kauniyah', label: 'Alam (Kauniyah)', shortLabel: 'Alam', color: '#14b8a6' },
		{ key: 'akhlak_sosial', label: 'Akhlak & Sosial', shortLabel: 'Akhlak', color: '#84cc16' },
		{ key: 'ilmu_akal', label: 'Ilmu & Akal', shortLabel: 'Ilmu', color: '#6366f1' }
	];

	const chartData = $derived.by(() => {
		const scores = comparison[selectedPhase];
		return dimensions
			.map((d) => ({
				key: d.key,
				label: d.shortLabel,
				fullLabel: d.label,
				value: Math.round((scores?.[d.key] ?? 0) * 1000) / 10,
				color: d.color
			}))
			.filter((d) => d.value > 0);
	});
</script>

<Card class="flex flex-col">
	<CardHeader class="flex flex-row items-start justify-between gap-4 pb-2">
		<div>
			<CardTitle class="flex items-center gap-2 text-base">
				<PieChartIcon class="size-4 text-primary" />
				Proporsi 9 Tema ({selectedPhase})
			</CardTitle>
			<CardDescription>
				Distribusi bobot ekspresi rata-rata (%) pada fase {selectedPhase}.
			</CardDescription>
		</div>

		<div class="flex rounded-lg border bg-muted/40 p-0.5 text-xs">
			<button
				type="button"
				onclick={() => (selectedPhase = 'Makkiyah')}
				class="rounded-md px-2.5 py-1 font-medium transition-colors {selectedPhase === 'Makkiyah'
					? 'bg-background text-foreground shadow-xs'
					: 'text-muted-foreground hover:text-foreground'}"
			>
				Makkiyah
			</button>
			<button
				type="button"
				onclick={() => (selectedPhase = 'Madaniyah')}
				class="rounded-md px-2.5 py-1 font-medium transition-colors {selectedPhase === 'Madaniyah'
					? 'bg-background text-foreground shadow-xs'
					: 'text-muted-foreground hover:text-foreground'}"
			>
				Madaniyah
			</button>
		</div>
	</CardHeader>

	<CardContent class="space-y-2">
		{#if chartData.length === 0}
			<p class="py-16 text-center text-sm text-muted-foreground">
				Tidak ada ayat {selectedPhase} pada cakupan filter saat ini.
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
					padding={{ top: 20, bottom: 20, left: 52, right: 52 }}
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
