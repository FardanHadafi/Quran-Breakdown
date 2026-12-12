"""Download raw Quran datasets or generate a local sample fixture for testing."""

from __future__ import annotations

import argparse
import json
import urllib.request
from pathlib import Path

RAW_DIR = Path(__file__).resolve().parent / "data" / "raw"

SOURCES = {
    "quran-uthmani.xml": (
        "https://tanzil.net/res/text/uthmani/quran-uthmani.xml"
    ),
    "quran_id_bundle.json": (
        "https://cdn.jsdelivr.net/npm/quran-json@3.1.2/dist/quran_id.json"
    ),
}


def download_file(url: str, dest: Path) -> None:
    """Download a file from URL to destination using a standard User-Agent."""
    print(f"Downloading {url} -> {dest}")
    req = urllib.request.Request(url, headers={"User-Agent": "Quran-Breakdown-Pipeline/1.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        dest.write_bytes(resp.read())


def create_sample_fixtures() -> None:
    """Create minimal sample raw files so build_dataset.py can be tested offline."""
    RAW_DIR.mkdir(parents=True, exist_ok=True)

    sample_xml = """<?xml version="1.0" encoding="utf-8" ?>
<quran>
  <sura index="1" name="الفاتحة">
    <aya index="1" text="بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ" />
    <aya index="2" text="ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ" />
  </sura>
  <sura index="112" name="الإخلاص">
    <aya index="1" text="قُلْ هُوَ ٱللَّهُ أَحَدٌ" />
  </sura>
</quran>
"""
    (RAW_DIR / "quran-uthmani.xml").write_text(sample_xml, encoding="utf-8")

    sample_translations = {
        "1:1": "Dengan nama Allah Yang Maha Pengasih, Maha Penyayang.",
        "1:2": "Segala puji bagi Allah, Tuhan seluruh alam,",
        "112:1": "Katakanlah (Muhammad), \"Dialah Allah, Yang Maha Esa.\"",
    }
    (RAW_DIR / "translation_id_kemenag.json").write_text(
        json.dumps(sample_translations, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    sample_metadata = [
        {"number": 1, "name": "Al-Fatihah", "revelation_type": "Makkiyah", "default_juz": 1},
        {"number": 112, "name": "Al-Ikhlas", "revelation_type": "Makkiyah", "default_juz": 30},
    ]
    (RAW_DIR / "surah_metadata.json").write_text(
        json.dumps(sample_metadata, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    sample_morphology = [
        {"surah": 1, "ayah": 1, "word": "بِسْمِ", "lemma": "اسْم", "root": "س م و", "pos": "N"},
        {"surah": 1, "ayah": 1, "word": "ٱللَّهِ", "lemma": "ٱللَّه", "root": "ا ل ه", "pos": "PN"},
        {"surah": 1, "ayah": 1, "word": "ٱلرَّحْمَـٰنِ", "lemma": "رَحْمَٰن", "root": "ر ح م", "pos": "ADJ"},
        {"surah": 1, "ayah": 1, "word": "ٱلرَّحِيمِ", "lemma": "رَحِيم", "root": "ر ح م", "pos": "ADJ"},
        {"surah": 1, "ayah": 2, "word": "ٱلْحَمْدُ", "lemma": "حَمْد", "root": "ح م د", "pos": "N"},
        {"surah": 1, "ayah": 2, "word": "لِلَّهِ", "lemma": "ٱللَّه", "root": "ا ل ه", "pos": "PN"},
        {"surah": 1, "ayah": 2, "word": "رَبِّ", "lemma": "رَبّ", "root": "ر ب ب", "pos": "N"},
        {"surah": 1, "ayah": 2, "word": "ٱلْعَـٰلَمِينَ", "lemma": "عَالَم", "root": "ع ل م", "pos": "N"},
        {"surah": 112, "ayah": 1, "word": "قُلْ", "lemma": "قَالَ", "root": "ق و ل", "pos": "V"},
        {"surah": 112, "ayah": 1, "word": "هُوَ", "lemma": "هُوَ", "root": "", "pos": "PRON"},
        {"surah": 112, "ayah": 1, "word": "ٱللَّهُ", "lemma": "ٱللَّه", "root": "ا ل ه", "pos": "PN"},
        {"surah": 112, "ayah": 1, "word": "أَحَدٌ", "lemma": "أَحَد", "root": "أ ح د", "pos": "N"},
    ]
    (RAW_DIR / "quran_morphology.json").write_text(
        json.dumps(sample_morphology, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Sample fixtures created in {RAW_DIR}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch raw Quran datasets.")
    parser.add_argument(
        "--sample",
        action="store_true",
        help="Generate minimal sample fixtures instead of downloading full datasets.",
    )
    args = parser.parse_args()

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    if args.sample:
        create_sample_fixtures()
        return

    for filename, url in SOURCES.items():
        dest = RAW_DIR / filename
        try:
            download_file(url, dest)
        except Exception as exc:
            print(f"Failed to download {filename}: {exc}")

    print(
        "\nCatatan: Untuk dataset morfologi lengkap (root & lemma), unduh dari:\n"
        "  - QUL: https://qul.tarteel.ai\n"
        "  - Quranic Arabic Corpus: https://corpus.quran.com/download/\n"
        "  - Atau mirror teks Arab: https://github.com/mustafa0x/quran-morphology\n"
        f"Lalu simpan ke {RAW_DIR / 'quran_morphology.json'}"
    )


if __name__ == "__main__":
    main()
