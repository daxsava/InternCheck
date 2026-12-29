"""Text cleaning and tokenising. src/lib/detector/clean.ts must do exactly the same."""

import json
import re
import unicodedata
from pathlib import Path

_CONFIG = json.loads((Path(__file__).parent.parent / "src/lib/detector/patterns.json").read_text("utf-8"))
_REPLACEMENTS = [(re.compile(pattern), value) for pattern, value in _CONFIG["replacements"]]
_TOKEN = re.compile(_CONFIG["token"])


def clean(text: str) -> str:
    text = unicodedata.normalize("NFKC", text).lower()
    for pattern, value in _REPLACEMENTS:
        text = pattern.sub(value, text)
    return text.strip()


def terms(cleaned: str) -> list[str]:
    """Single words followed by neighbouring pairs."""
    words = _TOKEN.findall(cleaned)
    return words + [f"{a} {b}" for a, b in zip(words, words[1:])]
