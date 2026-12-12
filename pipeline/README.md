# Quran-Breakdown Data Pipeline

Pipeline Python (pure standard library, Python 3.10+) untuk mengolah sumber teks Al-Qur'an terverifikasi menjadi dua file JSON siap pakai untuk aplikasi web SvelteKit 3:

- `quran_verses.json`: 6.236 ayat bernomor dengan teks Uthmani (*immutable*), teks ternormalisasi, terjemahan Bahasa Indonesia, token morfologi (`word`, `lemma`, `root`, `pos`), dan skor ekspresi multi-label.
- `quran_aggregates.json`: ringkasan statistik global (*top roots*, *top lemmas*, perbandingan Makkiyah vs. Madaniyah, dan ringkasan 114 surat) untuk *instant load* dashboard.

## Cara Menjalankan

### 1. Uji Coba Cepat (Mode Sample Offline)

```bash
cd pipeline
python fetch_sources.py --sample
python build_dataset.py
```

### 2. Data Lengkap (Produksi)

```bash
cd pipeline
python fetch_sources.py
```

Unduh dataset morfologi lengkap (akar kata & lemma) dari salah satu sumber berikut lalu simpan sebagai `pipeline/data/raw/quran_morphology.json`:
- [Quranic Universal Library (QUL)](https://qul.tarteel.ai)
- [Quranic Arabic Corpus](https://corpus.quran.com/download/) (atau mirror teks Arab `mustafa0x/quran-morphology`)

Kemudian jalankan:

```bash
python build_dataset.py
```

Secara otomatis hasil JSON akan disalin ke `../static/data/` agar langsung dapat diakses oleh aplikasi web SvelteKit 3 (`/data/quran_aggregates.json` dan `/data/quran_verses.json`).

## Atribusi Sumber

- Teks Arab Al-Qur'an: [Tanzil Project](https://tanzil.net) (CC BY 3.0 — teks suci tidak dimodifikasi).
- Morfologi & Akar Kata: [Quranic Arabic Corpus](https://corpus.quran.com) / [QUL](https://qul.tarteel.ai).
