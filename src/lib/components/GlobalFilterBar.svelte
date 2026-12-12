<script lang="ts">
	import { Filter, RotateCcw, Search, SlidersHorizontal, Sparkles } from '@lucide/svelte';
	import { Card, CardContent } from '#lib/components/ui/card/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import {
		DEFAULT_FILTERS,
		parseLatinRootQuery,
		type LengthBand,
		type NegationMode,
		type PosFilter,
		type QuranFilters,
		type ThemeFilter
	} from '#lib/analytics/quran-engine.js';
	import type { QuranAggregates, UslubType } from '#lib/types/quran.js';

	interface Props {
		filters: QuranFilters;
		surahs: QuranAggregates['surah_summary'];
		selectedRoot: string | null;
		onResetAll: () => void;
	}

	let { filters = $bindable(), surahs, selectedRoot, onResetAll }: Props = $props();
	let showAdvanced = $state(false);

	const presets: Array<{ label: string; apply: () => void }> = [
		{
			label: 'Juz 30 (Amma)',
			apply: () => {
				filters = { ...DEFAULT_FILTERS, juz: 30 };
			}
		},
		{
			label: 'Hukum di Madaniyah',
			apply: () => {
				filters = { ...DEFAULT_FILTERS, phase: 'Madaniyah', theme: 'hukum_syariat', minThemeScore: 0.35 };
			}
		},
		{
			label: 'Rahmat & Azab Bersamaan',
			apply: () => {
				filters = { ...DEFAULT_FILTERS, theme: 'targhib_tarhib' };
			}
		},
		{
			label: 'Kata Benda Teratas',
			apply: () => {
				filters = { ...DEFAULT_FILTERS, pos: 'N', excludeAuxiliary: true };
			}
		},
		{
			label: "Peta Kata 'Sabar'",
			apply: () => {
				filters = { ...DEFAULT_FILTERS, searchQuery: 'sabar' };
			}
		},
		{
			label: 'Ayat Kauniyah (Alam)',
			apply: () => {
				filters = { ...DEFAULT_FILTERS, theme: 'alam_kauniyah', minThemeScore: 0.35 };
			}
		},
		{
			label: 'Kumpulan Ayat Doa',
			apply: () => {
				filters = { ...DEFAULT_FILTERS, uslub: 'doa' };
			}
		}
	];

	const activeCount = $derived.by(() => {
		let count = 0;
		if (filters.phase !== 'all') count++;
		if (filters.juz !== 'all') count++;
		if (filters.surah !== 'all') count++;
		if (filters.pos !== 'all') count++;
		if (filters.excludeAuxiliary) count++;
		if (filters.lengthBand !== 'all') count++;
		if (filters.theme !== 'all') count++;
		if (filters.uslub !== 'all') count++;
		if (filters.negationMode !== 'all') count++;
		if (filters.searchQuery.trim()) count++;
		if (selectedRoot) count++;
		return count;
	});

	const latinRootHint = $derived(
		filters.searchQuery ? parseLatinRootQuery(filters.searchQuery) : null
	);
</script>

<Card class="border-primary/15 bg-card/80">
	<CardContent class="space-y-4 pt-5">
		<!-- Quick Discovery Presets -->
		<div class="flex flex-wrap items-center gap-2">
			<span class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
				<Sparkles class="size-3.5 text-amber-500" />
				Preset Penasaran:
			</span>
			{#each presets as preset (preset.label)}
				<button
					type="button"
					onclick={preset.apply}
					class="rounded-full border bg-muted/40 px-3 py-1 text-xs font-medium transition-colors hover:border-primary/40 hover:bg-primary/10"
				>
					{preset.label}
				</button>
			{/each}
		</div>

		<!-- Search & Primary Scope Row -->
		<div class="grid gap-3 md:grid-cols-12">
			<div class="relative md:col-span-5">
				<Search class="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
				<Input
					bind:value={filters.searchQuery}
					aria-label="Cari kata terjemahan, teks Arab, atau kode akar Latin"
					placeholder="Cari kata ID (sabar), Arab, atau kode akar (r-h-m)..."
					class="pl-8"
				/>
				{#if latinRootHint}
					<span class="absolute top-2 right-2.5 font-arabic text-xs text-primary" dir="rtl">
						= {latinRootHint}
					</span>
				{/if}
			</div>

			<div class="md:col-span-2">
				<select
					bind:value={filters.phase}
					aria-label="Fase Turunnya Ayat"
					class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
				>
					<option value="all">Semua Fase</option>
					<option value="Makkiyah">Makkiyah</option>
					<option value="Madaniyah">Madaniyah</option>
				</select>
			</div>

			<div class="md:col-span-2">
				<select
					bind:value={filters.juz}
					aria-label="Pilih Juz"
					class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
				>
					<option value="all">Semua Juz (1–30)</option>
					{#each Array.from({ length: 30 }, (_, i) => i + 1) as j (j)}
						<option value={j}>Juz {j}</option>
					{/each}
				</select>
			</div>

			<div class="md:col-span-3">
				<select
					bind:value={filters.surah}
					aria-label="Pilih Surat"
					class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
				>
					<option value="all">Semua Surat (114)</option>
					{#each surahs as s (s.surah_number)}
						<option value={s.surah_number}>{s.surah_number}. {s.surah_name}</option>
					{/each}
				</select>
			</div>
		</div>

		<!-- Controls Row -->
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="flex flex-wrap items-center gap-2">
				<div class="flex items-center gap-1.5 text-xs text-muted-foreground">
					<Filter class="size-3.5" />
					<span>Jenis Kata:</span>
				</div>
				<div class="flex flex-wrap rounded-lg border bg-muted/40 p-0.5 text-xs">
					{#each [
						{ value: 'all', label: 'Semua' },
						{ value: 'N', label: 'Kata Benda (Ism)' },
						{ value: 'V', label: 'Kata Kerja (Fi\'il)' },
						{ value: 'ADJ', label: 'Kata Sifat' },
						{ value: 'PN', label: 'Nama Diri' }
					] as item (item.value)}
						<button
							type="button"
							onclick={() => (filters.pos = item.value as PosFilter)}
							class="rounded-md px-2.5 py-1 font-medium transition-colors {filters.pos === item.value
								? 'bg-background text-foreground shadow-xs'
								: 'text-muted-foreground hover:text-foreground'}"
						>
							{item.label}
						</button>
					{/each}
				</div>
			</div>

			<div class="flex items-center gap-2">
				<Button
					variant="outline"
					size="sm"
					aria-expanded={showAdvanced}
					onclick={() => (showAdvanced = !showAdvanced)}
					class="gap-1.5 text-xs"
				>
					<SlidersHorizontal class="size-3.5" />
					Filter Lanjutan
					{#if activeCount > 0}
						<Badge variant="secondary" class="ml-0.5 px-1.5 py-0 text-[10px]">
							{activeCount}
						</Badge>
					{/if}
				</Button>

				{#if activeCount > 0}
					<Button variant="ghost" size="sm" onclick={onResetAll} class="gap-1 text-xs">
						<RotateCcw class="size-3.5" />
						Reset
					</Button>
				{/if}
			</div>
		</div>

		<!-- Advanced Breakdown Filters -->
		{#if showAdvanced}
			<div class="grid gap-4 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2 lg:grid-cols-4">
				<div class="space-y-1.5">
					<label for="theme-select" class="text-xs font-medium text-muted-foreground">
						Tema Ekspresi
					</label>
					<select
						id="theme-select"
						bind:value={filters.theme}
						class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
					>
						<option value="all">Semua Tema</option>
						<option value="rahmat_ampunan">Rahmat &amp; Pengampunan</option>
						<option value="peringatan_azab">Peringatan &amp; Pembalasan</option>
						<option value="tauhid_akidah">Tauhid &amp; Keimanan</option>
						<option value="hukum_syariat">Hukum &amp; Syariat</option>
						<option value="kisah_sejarah">Kisah Nabi &amp; Sejarah</option>
						<option value="hari_akhir">Hari Akhir &amp; Kiamat</option>
						<option value="alam_kauniyah">Alam Semesta (Kauniyah)</option>
						<option value="akhlak_sosial">Akhlak &amp; Sosial</option>
						<option value="ilmu_akal">Ilmu, Akal &amp; Tadabbur</option>
						<option value="targhib_tarhib">Targhib &amp; Tarhib (Rahmat + Azab)</option>
					</select>
				</div>

				<div class="space-y-1.5 sm:col-span-2 lg:col-span-4">
					<span class="text-xs font-medium text-muted-foreground">
						Gaya Bahasa (Uslub Al-Qur'an)
					</span>
					<div class="flex flex-wrap gap-1.5">
						{#each [
							{ value: 'all', label: 'Semua Gaya' },
							{ value: 'doa', label: 'Ayat Doa (Munajat)' },
							{ value: 'amtsal', label: 'Perumpamaan (Amtsal)' },
							{ value: 'qul', label: 'Perintah "Qul"' },
							{ value: 'qasam', label: 'Sumpah Ilahi (Qasam)' }
						] as u (u.value)}
							<button
								type="button"
								onclick={() => (filters.uslub = u.value as 'all' | UslubType)}
								class="rounded-full border px-3 py-1 text-xs font-medium transition-colors {filters.uslub === u.value
									? 'border-primary bg-primary text-primary-foreground'
									: 'bg-background text-muted-foreground hover:text-foreground'}"
							>
								{u.label}
							</button>
						{/each}
					</div>
				</div>

				<div class="space-y-1.5">
					<label for="length-select" class="text-xs font-medium text-muted-foreground">
						Panjang Ayat
					</label>
					<select
						id="length-select"
						bind:value={filters.lengthBand}
						class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
					>
						<option value="all">Semua Panjang</option>
						<option value="short">Pendek (≤ 7 kata)</option>
						<option value="medium">Sedang (8–20 kata)</option>
						<option value="long">Panjang (&gt; 20 kata)</option>
					</select>
				</div>

				<div class="space-y-1.5">
					<label for="neg-select" class="text-xs font-medium text-muted-foreground">
						Konteks Negasi Arab
					</label>
					<select
						id="neg-select"
						bind:value={filters.negationMode}
						class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
					>
						<option value="all">Semua Konteks</option>
						<option value="without_negation">Tanpa Partikel Negasi</option>
						<option value="with_negation">Mengandung Negasi (لا / لم / ما)</option>
					</select>
				</div>

				<div class="flex flex-col justify-between space-y-2">
					{#if filters.theme !== 'all' && filters.theme !== 'targhib_tarhib'}
						<div class="space-y-1">
							<div class="flex justify-between text-xs">
								<span class="text-muted-foreground">Ambang Skor Tema</span>
								<span class="font-medium tabular-nums">≥ {Math.round(filters.minThemeScore * 100)}%</span>
							</div>
							<input
								type="range"
								min="0.1"
								max="0.9"
								step="0.05"
								bind:value={filters.minThemeScore}
								class="w-full accent-primary"
							/>
						</div>
					{/if}

					<label class="flex cursor-pointer items-center gap-2 text-xs font-medium">
						<input
							type="checkbox"
							bind:checked={filters.excludeAuxiliary}
							class="size-4 rounded border-input text-primary focus:ring-primary"
						/>
						<span>Sembunyikan kata bantu (ق و ل, ك و ن)</span>
					</label>
				</div>
			</div>
		{/if}
	</CardContent>
</Card>
