<script lang="ts">
	import { ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, Search } from '@lucide/svelte';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#lib/components/ui/card/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import type { QuranAggregates, QuranVerse } from '#lib/types/quran.js';

	interface Props {
		surahs: QuranAggregates['surah_summary'];
		filteredVerses: QuranVerse[];
	}

	let { surahs, filteredVerses }: Props = $props();

	const PAGE_SIZE = 10;
	let surahSearch = $state('');
	let currentPage = $state(1);

	const verseCountBySurah = $derived.by(() => {
		const map = new Map<number, number>();
		for (const v of filteredVerses) {
			map.set(v.surah_number, (map.get(v.surah_number) ?? 0) + 1);
		}
		return map;
	});

	const matchingSurahs = $derived.by(() => {
		const q = surahSearch.trim().toLowerCase();
		return surahs.filter((s) => {
			const count = verseCountBySurah.get(s.surah_number) ?? 0;
			if (count === 0) return false;
			if (!q) return true;
			return (
				s.surah_name.toLowerCase().includes(q) ||
				String(s.surah_number) === q
			);
		});
	});

	const totalPages = $derived(Math.max(Math.ceil(matchingSurahs.length / PAGE_SIZE), 1));

	$effect(() => {
		surahSearch;
		filteredVerses;
		currentPage = 1;
	});

	const paginatedSurahs = $derived(
		matchingSurahs.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
	);
</script>

<Card>
	<CardHeader class="space-y-3 pb-4">
		<div class="flex flex-wrap items-start justify-between gap-3">
			<div>
				<CardTitle class="flex items-center gap-2 text-base">
					<BookOpen class="size-4 text-primary" />
					Daftar Surat Al-Qur'an
				</CardTitle>
				<CardDescription>
					Menampilkan {matchingSurahs.length} surat sesuai filter aktif ({PAGE_SIZE} surat per halaman). Klik surat untuk melihat ayat-ayatnya.
				</CardDescription>
			</div>

			<div class="relative w-full sm:w-64">
				<Search class="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
				<Input
					bind:value={surahSearch}
					aria-label="Cari nama atau nomor surat"
					placeholder="Cari nama atau nomor surat..."
					class="pl-8"
				/>
			</div>
		</div>
	</CardHeader>

	<CardContent class="space-y-4">
		{#if paginatedSurahs.length === 0}
			<div class="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
				Tidak ada surat yang cocok dengan pencarian atau filter saat ini.
			</div>
		{:else}
			<div class="grid gap-2.5 sm:grid-cols-2">
				{#each paginatedSurahs as surah (surah.surah_number)}
					{@const matchCount = verseCountBySurah.get(surah.surah_number) ?? 0}
					{@const topRootsList = Object.entries(surah.top_roots).slice(0, 3)}
					<a
						href="/surat/{surah.surah_number}"
						class="group flex items-center justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors hover:border-primary/40 hover:bg-muted/30"
					>
						<div class="min-w-0 space-y-1">
							<div class="flex items-center gap-2">
								<Badge variant="outline" class="tabular-nums">#{surah.surah_number}</Badge>
								<span class="truncate font-semibold">{surah.surah_name}</span>
								<Badge variant="secondary" class="text-[10px]">
									{surah.revelation_type}
								</Badge>
							</div>
							<div class="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
								<span>{matchCount} ayat terfilter</span>
								{#if topRootsList.length > 0}
									<span>• Akar utama:</span>
									{#each topRootsList as [root] (root)}
										<span class="font-arabic font-medium text-foreground" dir="rtl">{root}</span>
									{/each}
								{/if}
							</div>
						</div>

						<ArrowUpRight class="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
					</a>
				{/each}
			</div>

			<!-- Pagination Controls (10 surahs per page) -->
			<nav aria-label="Paginasi daftar surat" class="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
				<span>
					Halaman <strong class="text-foreground">{currentPage}</strong> dari <strong class="text-foreground">{totalPages}</strong>
					({matchingSurahs.length} surat)
				</span>

				<div class="flex items-center gap-1.5">
					<Button
						variant="outline"
						size="sm"
						disabled={currentPage <= 1}
						onclick={() => (currentPage = Math.max(1, currentPage - 1))}
					>
						<ChevronLeft class="mr-1 size-3.5" />
						Sebelumnya
					</Button>
					<Button
						variant="outline"
						size="sm"
						disabled={currentPage >= totalPages}
						onclick={() => (currentPage = Math.min(totalPages, currentPage + 1))}
					>
						Berikutnya
						<ChevronRight class="ml-1 size-3.5" />
					</Button>
				</div>
			</nav>
		{/if}
	</CardContent>
</Card>
