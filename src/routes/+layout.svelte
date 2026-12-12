<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const jsonLd = JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'WebApplication',
		name: 'Quran Breakdown',
		description:
			"Aplikasi analitik korpus Al-Qur'an 6.236 ayat: frekuensi akar kata Arab, komparasi 9 tema kandungan, gaya bahasa (uslub), dan bedah morfologi kata-per-kata.",
		applicationCategory: 'EducationalApplication',
		operatingSystem: 'Web',
		inLanguage: ['id', 'ar']
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta
		name="description"
		content="Bedah korpus 6.236 ayat Al-Qur'an: analisis frekuensi akar kata Arab, komparasi 9 tema (Rahmat, Azab, Tauhid, Hukum, Kisah, Kauniyah), gaya bahasa (Uslub), dan morfologi kata-per-kata."
	/>
	<meta property="og:type" content="website" />
	<meta property="og:title" content="Quran Breakdown — Analitik Korpus & Morfologi Al-Qur'an" />
	<meta
		property="og:description"
		content="Eksplorasi statistik 6.236 ayat Al-Qur'an: akar kata, tema kandungan, uslub, dan konkordansi interaktif."
	/>
	<meta name="twitter:card" content="summary" />
	{@html `<script type="application/ld+json">${jsonLd}<\/script>`}
</svelte:head>

{@render children()}
