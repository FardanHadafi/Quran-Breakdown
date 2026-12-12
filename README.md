# Quran Breakdown

Platform analitik korpus digital Al-Qur'an (**114 surat, 6.236 ayat bernomor**) untuk membedah frekuensi akar kata Arab (*root*), kata dasar (*lemma*), komparasi 9 tema kandungan, 4 gaya bahasa (*uslub*), peta persebaran surat, hingga bedah morfologi kata-per-kata secara interaktif langsung di browser.

## Fitur Utama

- **Dashboard Analitik Live (`/`):**
  - **Global Filter Bar & Preset 1-Klik:** Filter berdasarkan fase turunnya ayat (`Makkiyah` / `Madaniyah`), `Juz 1–30`, `Surat 1–114`, jenis kata (`N`, `V`, `ADJ`, `PN`), panjang ayat, konteks negasi Arab, **9 Tema Kandungan**, **4 Gaya Bahasa (*Uslub*: Doa, Amtsal, Qul, Qasam)**, serta pencarian teks Indonesia, Arab tanpa harakat, maupun transliterasi akar Latin (contoh: `r-h-m`).
  - **Visualisasi LayerChart:** *Pie Chart* dengan *callout label* untuk proporsi `Roots` / `Lemmas` / `Kata ID` serta komparasi 9 tema (`Rahmat & Pengampunan`, `Peringatan & Azab`, `Tauhid & Keimanan`, `Hukum & Syariat`, `Kisah Nabi & Sejarah`, `Hari Akhir & Kiamat`, `Alam Semesta / Kauniyah`, `Akhlak & Sosial`, `Ilmu, Akal & Tadabbur`).
  - **Peta Persebaran 114 Surat & Daftar Surat:** *Dispersion heatmap* seluruh 114 surat serta daftar surat dengan pencarian dan paginasi per 10 surat.
- **Halaman Analitik Surat (`/surat/[surah]`):** Analitik lengkap per surat (KPI, *Pie Chart* akar kata & 9 tema) beserta seluruh ayat surat tersebut.
- **Halaman Analitik Ayat (`/ayat/[surah]/[ayah]`):** Tampilan lengkap ayat, profil tema, komposisi kelas kata (*POS*), bedah morfologi kata-per-kata beserta frekuensi global akarnya di Al-Qur'an, dan daftar ayat terkait.
- **3 Lapisan Cache (*Read-Only*):** *In-memory singleton cache*, Browser Cache Storage API (`quran-breakdown-v1`), dan HTTP Edge Cache (`vercel.json`).

## Tech Stack

- **Frontend:** SvelteKit 3, Svelte 5 (Runes), TypeScript, Tailwind CSS v4, `shadcn-svelte`, `@lucide/svelte`, `layerchart`
- **Data Pipeline:** Bun / TypeScript & Python 3.10+ (*offline preprocessing*)
- **Package Manager & Runtime:** [Bun](https://bun.sh)
- **Deployment:** `@sveltejs/adapter-vercel` (Vercel) & `@sveltejs/adapter-static` (lokal)

## Struktur Proyek

```text
Quran-Breakdown/
├── pipeline/                 # Skrip pengolah data offline (Python & Bun)
│   ├── lexicons/             # Kamus akar kata 9 tema, stopwords, & negasi
│   ├── build_dataset.ts      # Runner Bun untuk menghasilkan JSON 6.236 ayat
│   ├── build_dataset.py      # Alternatif runner Python 3.10+
│   └── fetch_sources.py      # Pengunduh sumber mentah & mode --sample
├── src/
│   ├── lib/
│   │   ├── analytics/        # Mesin analitik live & helper detail ayat
│   │   ├── components/       # GlobalFilterBar, LayerChart, SurahDirectory, UI
│   │   ├── data/             # In-memory & Cache Storage API (quran-cache.ts)
│   │   └── types/            # Kontrak tipe TypeScript
│   └── routes/
│       ├── +page.svelte                  # Dashboard utama
│       ├── surat/[surah]/+page.svelte    # Analitik & daftar ayat per surat
│       └── ayat/[surah]/[ayah]/+page.svelte # Bedah morfologi per ayat
├── static/
│   ├── data/                 # Dataset JSON matang (quran_aggregates.json & quran_verses.json)
│   ├── llms.txt              # Panduan agentic search
│   ├── robots.txt
│   └── sitemap.xml
└── vercel.json               # Konfigurasi Cache-Control & security headers
```

## Cara Menjalankan

### 1. Instalasi Dependensi

```sh
bun install
```

### 2. Mode Pengembangan

```sh
bun run dev
```

### 3. Mengolah Ulang Dataset (Opsional)

Dataset matang sudah tersedia di `static/data/`. Jika Anda memperbarui leksikon di `pipeline/lexicons/expressions.json` dan memiliki sumber mentah di `pipeline/data/raw/`, jalankan:

```sh
bun run pipeline
```

### 4. Pemeriksaan Tipe & Build Produksi

```sh
bun run check
bun run build
bun run preview
```

## Atribusi Sumber Data

- **Teks Arab Al-Qur'an:** [Tanzil Project](https://tanzil.net) (CC BY 3.0 — teks suci tidak dimodifikasi).
- **Morfologi, Akar Kata & Lemma:** [Quranic Arabic Corpus](https://corpus.quran.com) / [`mustafa0x/quran-morphology`](https://github.com/mustafa0x/quran-morphology) / [Quranic Universal Library (QUL)](https://qul.tarteel.ai).
- **Terjemahan Bahasa Indonesia:** Paket terjemahan Bahasa Indonesia (`quran-json`).
