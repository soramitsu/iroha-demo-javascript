#!/usr/bin/env python3
"""Generate the complete renderer locale matrix from an extracted UI catalog.

This maintenance utility expects CTranslate2, Transformers, and OpenCC in the
selected Python environment. It does not download or bundle a translation
model. Example:

    node_modules/.bin/esbuild scripts/extract-complete-i18n-catalog.ts \
      --bundle --platform=node --format=esm \
      --outfile=/tmp/iroha-extract-i18n.mjs
    node /tmp/iroha-extract-i18n.mjs \
      --output /tmp/iroha-i18n-source.json
    python scripts/generate-complete-i18n.py \
      --catalog /tmp/iroha-i18n-source.json \
      --model /path/to/nllb-200-distilled-600M-ct2 \
      --output src/i18n/completeUiTranslations.ts

The source catalog is intentionally separate so extraction and translation can
be reviewed independently. Placeholders and protocol terms are protected from
the model and restored byte-for-byte.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import multiprocessing
import re
import tempfile
from pathlib import Path
from typing import Any, Iterable

import ctranslate2
from opencc import OpenCC
from transformers import AutoTokenizer


SOURCE_LANGUAGE = "eng_Latn"
OFFICIAL_TOKENIZER = "facebook/nllb-200-distilled-600M"
OFFICIAL_TOKENIZER_REVISION = "f8d333a098d19b4fd9a8b18f94170487ad3f821d"

TARGET_LANGUAGES = {
    "ar-SA": "arb_Arab",
    "az-AZ": "azj_Latn",
    "ca-ES": "cat_Latn",
    "cs-CZ": "ces_Latn",
    "de-DE": "deu_Latn",
    "es-ES": "spa_Latn",
    "fa-IR": "pes_Arab",
    "fi-FI": "fin_Latn",
    "fr-FR": "fra_Latn",
    "he-IL": "heb_Hebr",
    "hi-IN": "hin_Deva",
    "hu-HU": "hun_Latn",
    "id-ID": "ind_Latn",
    "it-IT": "ita_Latn",
    "ja-JP": "jpn_Jpan",
    "ko-KR": "kor_Hang",
    "ms-MY": "zsm_Latn",
    "nb-NO": "nob_Latn",
    "nl-NL": "nld_Latn",
    "pl-PL": "pol_Latn",
    "pt-PT": "por_Latn",
    "ru-RU": "rus_Cyrl",
    "sr-RS": "srp_Cyrl",
    "sl-SI": "slv_Latn",
    "tr-TR": "tur_Latn",
    "uk-UA": "ukr_Cyrl",
    "ur-PK": "urd_Arab",
    "vi-VN": "vie_Latn",
    "zh-CN": "zho_Hans",
    "zh-TW": "zho_Hant",
}

PROTECTED_TERMS = (
    "IrohaConnect",
    "WalletConnect",
    "SoraCloud",
    "Hugging Face",
    "WebAuthn",
    "MINAMOTO",
    "Minamoto",
    "TAIRA",
    "Taira",
    "SORA",
    "Sora",
    "SCCP",
    "Torii",
    "Iroha",
    "Kaigi",
    "NetworkId",
    "I105",
    "XOR",
    "SBD",
    "NPOS",
    "PLAIN",
    "DPAPI",
    "Groth16",
    "BN254",
    "OpenAPI",
    "ZXing",
    "TRON",
    "BSC",
    "TON",
    "Solana",
    "VPN",
    "VRF",
    "PoW",
    "QR",
    "JSON",
    "SDK",
    "IVM",
    "WSV",
    "ZK",
    "API",
    "URL",
    "IH58",
)

PROTECTED_PATTERN = re.compile(
    "|".join(
        [
            r"\{[A-Za-z_][A-Za-z0-9_]*\}",
            r"`[^`]+`",
            r"https?://[^\s)\]}>,]+",
            r"/v\d+/[^\s)\]}>,]+",
            r"\b[A-Za-z0-9][A-Za-z0-9._-]*#[A-Za-z0-9][A-Za-z0-9._-]*\b",
            r"\b(?:[A-Fa-f0-9]{32,}|[A-Za-z0-9]{28,})\b",
            *(rf"(?<![\w]){re.escape(term)}(?![\w])" for term in PROTECTED_TERMS),
        ]
    )
)
MARKER_PATTERN = re.compile(r"ZXQPH(\d+)QXZ", re.IGNORECASE)
DAMAGED_MARKER_PATTERN = re.compile(r"@@(?:PH|ПХ)_?\d+@@", re.IGNORECASE)
PARAMETER_PATTERN = re.compile(r"\{([A-Za-z_][A-Za-z0-9_]*)\}")
VISIBLE_TEXT_PATTERN = re.compile(r"[A-Za-z\u00C0-\u024F\u0370-\u052F\u0600-\u06FF\u0900-\u097F\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]")

_WORKER_TOKENIZER: Any | None = None
_WORKER_TRANSLATOR: ctranslate2.Translator | None = None


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", required=True, type=Path)
    parser.add_argument("--model", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--workers", type=int, default=2)
    parser.add_argument("--threads-per-worker", type=int, default=6)
    parser.add_argument("--beam-size", type=int, default=2)
    return parser.parse_args()


def protect_text(text: str) -> tuple[str, list[str]]:
    protected: list[str] = []

    def replace(match: re.Match[str]) -> str:
        marker = f"ZXQPH{len(protected):03d}QXZ"
        protected.append(match.group(0))
        return marker

    return PROTECTED_PATTERN.sub(replace, text), protected


def restore_text(text: str, protected: list[str]) -> str | None:
    seen = [int(match.group(1)) for match in MARKER_PATTERN.finditer(text)]
    if sorted(seen) != list(range(len(protected))) or len(seen) != len(protected):
        return None

    def replace(match: re.Match[str]) -> str:
        return protected[int(match.group(1))]

    return MARKER_PATTERN.sub(replace, text)


def split_protected(text: str) -> list[tuple[bool, str]]:
    segments: list[tuple[bool, str]] = []
    cursor = 0
    for match in PROTECTED_PATTERN.finditer(text):
        if match.start() > cursor:
            segments.append((False, text[cursor : match.start()]))
        segments.append((True, match.group(0)))
        cursor = match.end()
    if cursor < len(text):
        segments.append((False, text[cursor:]))
    return segments


def is_translatable(text: str) -> bool:
    return bool(VISIBLE_TEXT_PATTERN.search(text))


def decode_results(tokenizer: Any, target_language: str, results: Iterable[Any]) -> list[str]:
    translations: list[str] = []
    for result in results:
        tokens = result.hypotheses[0]
        if tokens and tokens[0] == target_language:
            tokens = tokens[1:]
        token_ids = tokenizer.convert_tokens_to_ids(tokens)
        translations.append(
            tokenizer.decode(
                token_ids,
                skip_special_tokens=True,
                clean_up_tokenization_spaces=False,
            ).strip()
        )
    return translations


def template_parameters(value: str) -> list[str]:
    return sorted(PARAMETER_PATTERN.findall(value))


def validate_translation(source: str, translation: str, locale: str) -> None:
    if is_translatable(source) and not translation.strip():
        raise ValueError(f"{locale} produced a blank translation for {source!r}")
    if MARKER_PATTERN.search(translation) or DAMAGED_MARKER_PATTERN.search(translation):
        raise ValueError(f"{locale} left a placeholder marker in {source!r}: {translation!r}")
    if template_parameters(translation) != template_parameters(source):
        raise ValueError(
            f"{locale} changed parameters for {source!r}: {translation!r}"
        )


def translate_batch(
    translator: ctranslate2.Translator,
    tokenizer: Any,
    texts: list[str],
    target_language: str,
    beam_size: int,
) -> list[str]:
    if not texts:
        return []
    source_tokens = [
        tokenizer.convert_ids_to_tokens(tokenizer.encode(text)) for text in texts
    ]
    longest_source = max(len(tokens) for tokens in source_tokens)
    results = translator.translate_batch(
        source_tokens,
        target_prefix=[[target_language] for _ in texts],
        batch_type="tokens",
        max_batch_size=3072,
        beam_size=beam_size,
        coverage_penalty=0.1,
        max_input_length=512,
        max_decoding_length=max(32, min(512, longest_source * 4 + 16)),
        no_repeat_ngram_size=4,
        repetition_penalty=1.05,
    )
    translations = decode_results(tokenizer, target_language, results)
    if len(translations) != len(texts):
        raise RuntimeError(
            f"translation batch returned {len(translations)} rows for {len(texts)} inputs"
        )
    return translations


def initialize_worker(model_path: str, threads: int) -> None:
    global _WORKER_TOKENIZER, _WORKER_TRANSLATOR
    _WORKER_TOKENIZER = AutoTokenizer.from_pretrained(
        OFFICIAL_TOKENIZER,
        revision=OFFICIAL_TOKENIZER_REVISION,
        src_lang=SOURCE_LANGUAGE,
    )
    _WORKER_TRANSLATOR = ctranslate2.Translator(
        model_path,
        device="cpu",
        compute_type="int8",
        inter_threads=1,
        intra_threads=threads,
    )


def translate_locale(task: tuple[str, str, list[str], int]) -> tuple[str, list[str]]:
    locale, target_language, sources, beam_size = task
    if _WORKER_TOKENIZER is None or _WORKER_TRANSLATOR is None:
        raise RuntimeError("translation worker was not initialized")
    tokenizer = _WORKER_TOKENIZER
    translator = _WORKER_TRANSLATOR
    model_target = "zho_Hans" if target_language == "zho_Hant" else target_language
    protected_sources = [protect_text(source) for source in sources]
    model_inputs = [item[0] for item in protected_sources]
    model_outputs = translate_batch(
        translator,
        tokenizer,
        model_inputs,
        model_target,
        beam_size,
    )

    translations: list[str | None] = []
    fallback_indexes: list[int] = []
    for index, (output, (_, protected)) in enumerate(
        zip(model_outputs, protected_sources)
    ):
        restored = restore_text(output, protected)
        if restored is None or (is_translatable(sources[index]) and not restored):
            fallback_indexes.append(index)
            translations.append(None)
        else:
            translations.append(restored)

    if fallback_indexes:
        fallback_segments: list[str] = []
        segment_layouts: dict[int, list[tuple[bool, str | int]]] = {}
        for index in fallback_indexes:
            layout: list[tuple[bool, str | int]] = []
            for protected, segment in split_protected(sources[index]):
                if protected or not is_translatable(segment):
                    layout.append((True, segment))
                else:
                    layout.append((False, len(fallback_segments)))
                    fallback_segments.append(segment)
            segment_layouts[index] = layout
        translated_segments = translate_batch(
            translator,
            tokenizer,
            fallback_segments,
            model_target,
            beam_size,
        )
        for index, layout in segment_layouts.items():
            translations[index] = "".join(
                str(value) if protected else translated_segments[int(value)]
                for protected, value in layout
            ).strip()

    if len(translations) != len(sources):
        raise RuntimeError(
            f"{locale} produced {len(translations)} rows for {len(sources)} sources"
        )
    finalized: list[str] = []
    for translation, source in zip(translations, sources):
        if translation is None:
            raise ValueError(f"{locale} did not translate {source!r}")
        validate_translation(source, translation, locale)
        finalized.append(translation)
    if target_language == "zho_Hant":
        converter = OpenCC("s2twp")
        finalized = [converter.convert(value) for value in finalized]
        for source, translation in zip(sources, finalized):
            validate_translation(source, translation, locale)
    return locale, finalized


def json_literal(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def render_typescript(
    keys: list[str],
    english: list[str],
    translations: dict[str, list[str]],
    catalog_sha256: str,
) -> str:
    locale_union = " | ".join(json_literal(locale) for locale in TARGET_LANGUAGES)
    lines = [
        "/* eslint-disable prettier/prettier */",
        "/**",
        " * Generated complete UI translations for strings not covered by the legacy locale tables.",
        " * Keys and locale values are positional; integrity is enforced by tests/i18n.spec.ts.",
        f" * Catalog SHA-256: {catalog_sha256}",
        f" * Tokenizer: {OFFICIAL_TOKENIZER}@{OFFICIAL_TOKENIZER_REVISION}",
        " */",
        f"export type CompleteUiLocale = {locale_union};",
        f"export const COMPLETE_UI_TRANSLATION_KEYS = {json_literal(keys)} as const;",
        f"export const COMPLETE_UI_ENGLISH_VALUES = {json_literal(english)} as const;",
        "",
        "const LOCALE_VALUES: Record<CompleteUiLocale, readonly string[]> = {",
    ]
    for locale in TARGET_LANGUAGES:
        lines.append(f"  {json_literal(locale)}: {json_literal(translations[locale])},")
    lines.extend(
        [
            "};",
            "",
            "const parameters = (value: string): string[] =>",
            "  [...value.matchAll(/\\{([\\w]+)\\}/g)].map((match) => match[1]).sort();",
            "",
            "const buildTable = (label: string, values: readonly string[]): Record<string, string> => {",
            "  if (values.length !== COMPLETE_UI_TRANSLATION_KEYS.length) {",
            "    throw new Error(`${label} has ${values.length} complete UI values for ${COMPLETE_UI_TRANSLATION_KEYS.length} keys.`);",
            "  }",
            "  return Object.fromEntries(",
            "    COMPLETE_UI_TRANSLATION_KEYS.map((key, index) => {",
            "      const value = values[index];",
            '      if (typeof value !== "string" || !value.trim()) {',
            "        throw new Error(`${label} has a blank complete UI translation for ${key}.`);",
            "      }",
            "      if (/ZXQPH\\d+QXZ|@@(?:PH|ПХ)_?\\d+@@/iu.test(value)) {",
            "        throw new Error(`${label} has a damaged placeholder marker for ${key}.`);",
            "      }",
            "      const expected = parameters(COMPLETE_UI_ENGLISH_VALUES[index]);",
            "      const actual = parameters(value);",
            '      if (expected.join("\\u0000") !== actual.join("\\u0000")) {',
            "        throw new Error(`${label} changed interpolation parameters for ${key}.`);",
            "      }",
            "      return [key, value];",
            "    }),",
            "  );",
            "};",
            "",
            'export const COMPLETE_UI_ENGLISH_SOURCE = buildTable("en-US", COMPLETE_UI_ENGLISH_VALUES);',
            "",
            "export const COMPLETE_UI_TRANSLATIONS: Record<CompleteUiLocale, Record<string, string>> =",
            "  Object.fromEntries(",
            "    Object.entries(LOCALE_VALUES).map(([locale, values]) => [",
            "      locale,",
            "      buildTable(locale, values),",
            "    ]),",
            "  ) as Record<CompleteUiLocale, Record<string, string>>;",
            "",
        ]
    )
    return "\n".join(lines)


def main() -> None:
    args = parse_args()
    catalog_bytes = args.catalog.read_bytes()
    payload = json.loads(catalog_bytes)
    entries = payload.get("entries")
    if not isinstance(entries, list) or not entries:
        raise ValueError("catalog entries must be a non-empty array")
    keys: list[str] = []
    english: list[str] = []
    seen_keys: set[str] = set()
    for index, entry in enumerate(entries):
        if not isinstance(entry, dict):
            raise ValueError(f"catalog entry {index} must be an object")
        key = entry.get("key")
        source = entry.get("english")
        if not isinstance(key, str) or not key.strip():
            raise ValueError(f"catalog entry {index} has an invalid key")
        if not isinstance(source, str) or not source.strip():
            raise ValueError(f"catalog entry {index} has invalid English copy")
        if key in seen_keys:
            raise ValueError(f"catalog contains duplicate key {key!r}")
        if template_parameters(key) != template_parameters(source):
            raise ValueError(f"catalog source changed parameters for {key!r}")
        seen_keys.add(key)
        keys.append(key)
        english.append(source)
    tasks = [
        (
            locale,
            target_language,
            english,
            args.beam_size,
        )
        for locale, target_language in TARGET_LANGUAGES.items()
    ]
    context = multiprocessing.get_context("spawn")
    results: dict[str, list[str]] = {}
    with context.Pool(
        processes=args.workers,
        initializer=initialize_worker,
        initargs=(str(args.model), args.threads_per_worker),
    ) as pool:
        for locale, values in pool.imap_unordered(translate_locale, tasks):
            results[locale] = values
            print(f"translated {locale} ({len(results)}/{len(tasks)})", flush=True)
    if set(results) != set(TARGET_LANGUAGES):
        raise RuntimeError("translation output locale set does not match the target locale set")
    rendered = render_typescript(
        keys,
        english,
        results,
        hashlib.sha256(catalog_bytes).hexdigest(),
    )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(
        mode="w",
        encoding="utf-8",
        dir=args.output.parent,
        prefix=f".{args.output.name}.",
        suffix=".tmp",
        delete=False,
    ) as temporary:
        temporary.write(rendered)
        temporary_path = Path(temporary.name)
    temporary_path.replace(args.output)
    print(
        json.dumps(
            {
                "keys": len(keys),
                "locales": len(results),
                "output": str(args.output),
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()
