"""Build processed Quran JSON datasets for the SvelteKit 3 web application."""

from __future__ import annotations

import argparse
import json
import re
import shutil
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR / "data" / "raw"
OUT_DIR = BASE_DIR / "data" / "processed"
LEXICON_PATH = BASE_DIR / "lexicons" / "expressions.json"
WEB_STATIC_DATA_DIR = BASE_DIR.parent / "static" / "data"

ARABIC_DIACRITICS_RE = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]")
ALEF_VARIANTS_RE = re.compile(r"[أإآٱ]")


def strip_diacritics(text: str) -> str:
    """Normalize Arabic text for search/analytics without altering the original Uthmani field."""
    cleaned = ARABIC_DIACRITICS_RE.sub("", text)
    return ALEF_VARIANTS_RE.sub("ا", cleaned)


def load_lexicon(path: Path) -> tuple[set[str], set[str], dict[str, set[str]]]:
    """Load negation particles, stopwords, and thematic root lexicons."""
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)

    negations = set(data.get("arabic_negations", []))
    stopwords = set(data.get("arabic_stopwords", []))
    themes = {
        key: set(val.get("roots", []))
        for key, val in data.get("themes", {}).items()
    }
    return negations, stopwords, themes


def load_morphology(path: Path) -> dict[tuple[int, int], list[dict[str, str]]]:
    """Load per-word morphological annotations keyed by (surah, ayah)."""
    if not path.exists():
        print(f"Warning: {path} not found. Proceeding without token-level root annotations.")
        return {}

    verse_tokens: dict[tuple[int, int], list[dict[str, str]]] = defaultdict(list)
    with open(path, "r", encoding="utf-8") as f:
        rows = json.load(f)

    for row in rows:
        key = (int(row["surah"]), int(row["ayah"]))
        verse_tokens[key].append({
            "word": row.get("word", ""),
            "lemma": row.get("lemma", ""),
            "root": row.get("root", ""),
            "pos": row.get("pos", ""),
        })
    return verse_tokens


def load_translations_and_metadata() -> tuple[dict[str, str], dict[int, dict]]:
    """Load Indonesian translations and surah metadata, with bundle fallback."""
    trans_path = RAW_DIR / "translation_id_kemenag.json"
    meta_path = RAW_DIR / "surah_metadata.json"
    bundle_path = RAW_DIR / "quran_id_bundle.json"

    translations: dict[str, str] = {}
    surah_meta: dict[int, dict] = {}

    if trans_path.exists():
        with open(trans_path, "r", encoding="utf-8") as f:
            translations = json.load(f)

    if meta_path.exists():
        with open(meta_path, "r", encoding="utf-8") as f:
            surah_meta = {int(s["number"]): s for s in json.load(f)}

    # Fallback if user downloaded quran_id_bundle.json from fetch_sources.py
    if (not translations or not surah_meta) and bundle_path.exists():
        with open(bundle_path, "r", encoding="utf-8") as f:
            bundle = json.load(f)
        for surah in bundle:
            s_num = int(surah["id"])
            if s_num not in surah_meta:
                rev_raw = str(surah.get("type", "meccan")).lower()
                rev_type = "Makkiyah" if rev_raw in {"meccan", "makkiyah"} else "Madaniyah"
                surah_meta[s_num] = {
                    "number": s_num,
                    "name": surah.get("transliteration", f"Surah {s_num}"),
                    "revelation_type": rev_type,
                    "default_juz": 1,
                }
            for verse in surah.get("verses", []):
                key = f"{s_num}:{verse['id']}"
                if key not in translations:
                    translations[key] = verse.get("translation", "")

    return translations, surah_meta


def score_expressions(
    tokens: list[dict[str, str]],
    normalized_text: str,
    negations: set[str],
    themes: dict[str, set[str]],
) -> dict[str, float]:
    """Compute multi-label expression scores with negation-aware damping."""
    words_norm = normalized_text.split()
    has_negation = any(w in negations for w in words_norm)
    roots = [t["root"] for t in tokens if t.get("root")]
    total_roots = max(len(roots), 1)

    scores: dict[str, float] = {}
    for theme, lexicon in themes.items():
        matches = sum(1 for r in roots if r in lexicon)
        raw_score = min(1.0, (matches / total_roots) * 2.5)
        if has_negation and raw_score > 0:
            raw_score *= 0.65
        scores[theme] = round(raw_score, 3)

    return scores


def build(copy_to_web: bool = True) -> None:
    """Parse raw sources and write quran_verses.json & quran_aggregates.json."""
    xml_path = RAW_DIR / "quran-uthmani.xml"
    if not xml_path.exists():
        raise FileNotFoundError(
            f"Missing {xml_path}. Run `python fetch_sources.py` or `python fetch_sources.py --sample` first."
        )

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    negations, stopwords, themes = load_lexicon(LEXICON_PATH)
    morphology_map = load_morphology(RAW_DIR / "quran_morphology.json")
    translations, surah_meta = load_translations_and_metadata()

    tree = ET.parse(xml_path)
    root_xml = tree.getroot()

    verses: list[dict] = []
    root_freq: Counter[str] = Counter()
    lemma_freq: Counter[str] = Counter()
    surah_root_matrix: dict[int, Counter[str]] = defaultdict(Counter)
    revelation_sums: dict[str, Counter[str]] = {
        "Makkiyah": Counter(),
        "Madaniyah": Counter(),
    }
    revelation_counts: Counter[str] = Counter()

    global_id = 0
    for sura_el in root_xml.findall("sura"):
        surah_num = int(sura_el.attrib["index"])
        meta = surah_meta.get(
            surah_num,
            {"name": sura_el.attrib.get("name", f"Surah {surah_num}"), "revelation_type": "Makkiyah", "default_juz": 1},
        )
        rev_type = meta["revelation_type"]

        # Only iterate numbered <aya> elements so unnumbered opening Basmalahs are not double-counted
        for aya_el in sura_el.findall("aya"):
            ayah_num = int(aya_el.attrib["index"])
            global_id += 1
            text_uthmani = aya_el.attrib["text"]
            text_norm = strip_diacritics(text_uthmani)
            tokens = morphology_map.get((surah_num, ayah_num), [])
            expr_scores = score_expressions(tokens, text_norm, negations, themes)

            for tok in tokens:
                root = tok.get("root", "")
                lemma = tok.get("lemma", "")
                if root and strip_diacritics(tok.get("word", "")) not in stopwords:
                    root_freq[root] += 1
                    surah_root_matrix[surah_num][root] += 1
                if lemma:
                    lemma_freq[lemma] += 1

            revelation_counts[rev_type] += 1
            for theme, score in expr_scores.items():
                revelation_sums[rev_type][theme] += score

            verses.append({
                "id": global_id,
                "surah_number": surah_num,
                "surah_name": meta["name"],
                "revelation_type": rev_type,
                "juz": meta.get("default_juz", 1),
                "ayah_number": ayah_num,
                "text_uthmani": text_uthmani,
                "text_normalized": text_norm,
                "translation_id": translations.get(f"{surah_num}:{ayah_num}", ""),
                "tokens": tokens,
                "expression_scores": expr_scores,
            })

    revelation_comparison = {}
    for rev_type, sums in revelation_sums.items():
        count = max(revelation_counts[rev_type], 1)
        revelation_comparison[rev_type] = {
            theme: round(sums[theme] / count, 4) for theme in themes
        }

    surah_numbers = sorted({v["surah_number"] for v in verses})
    aggregates = {
        "total_verses": len(verses),
        "top_roots": [{"root": r, "count": c} for r, c in root_freq.most_common(100)],
        "top_lemmas": [{"lemma": l, "count": c} for l, c in lemma_freq.most_common(100)],
        "revelation_comparison": revelation_comparison,
        "surah_summary": [
            {
                "surah_number": s_num,
                "surah_name": surah_meta.get(s_num, {}).get("name", f"Surah {s_num}"),
                "revelation_type": surah_meta.get(s_num, {}).get("revelation_type", "Makkiyah"),
                "top_roots": dict(surah_root_matrix[s_num].most_common(10)),
            }
            for s_num in surah_numbers
        ],
    }

    verses_out = OUT_DIR / "quran_verses.json"
    agg_out = OUT_DIR / "quran_aggregates.json"

    verses_out.write_text(json.dumps(verses, ensure_ascii=False), encoding="utf-8")
    agg_out.write_text(json.dumps(aggregates, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Built {len(verses)} verses -> {verses_out}")
    print(f"Built aggregates -> {agg_out}")

    if copy_to_web:
        WEB_STATIC_DATA_DIR.mkdir(parents=True, exist_ok=True)
        shutil.copy2(verses_out, WEB_STATIC_DATA_DIR / "quran_verses.json")
        shutil.copy2(agg_out, WEB_STATIC_DATA_DIR / "quran_aggregates.json")
        print(f"Copied JSON outputs to {WEB_STATIC_DATA_DIR}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build processed Quran JSON datasets.")
    parser.add_argument(
        "--no-copy",
        action="store_true",
        help="Do not copy generated JSON files to ../static/data/.",
    )
    args = parser.parse_args()
    build(copy_to_web=not args.no_copy)


if __name__ == "__main__":
    main()
