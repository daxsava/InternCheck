"""Loads EMSCAD, cleans it, removes copies, and splits it."""

import html
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.sparse.csgraph import connected_components
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import train_test_split

from clean import clean, terms

RAW = Path(__file__).parent.parent / "data/raw/emscad/fake_job_postings.csv"
SEED = 42
NEAR_DUPLICATE = 0.9
MIN_WORDS = 10
# company_profile is left out on purpose. It is empty for 68% of scams and 16% of genuine ads,
# which the model would learn as a shortcut, and students do not fill in such a field.
TEXT_COLUMNS = ["title", "description", "requirements", "benefits"]


def load() -> tuple[pd.DataFrame, dict]:
    raw = pd.read_csv(RAW)
    if set(raw["fraudulent"].unique()) != {0, 1}:
        raise SystemExit("Unexpected label values in 'fraudulent'")
    text = raw[TEXT_COLUMNS].fillna("").agg(" \n ".join, axis=1).map(html.unescape).map(clean)
    data = pd.DataFrame({"text": text, "label": raw["fraudulent"].astype(int)})
    stats = {"raw_rows": len(data), "raw_scam": int(data["label"].sum()), "empty": int((data["text"] == "").sum())}

    long_enough = data["text"].str.split().str.len() >= MIN_WORDS
    stats["too_short"] = int((~long_enough).sum())
    data = data[long_enough]

    before = len(data)
    data = data.drop_duplicates("text")
    stats["exact_duplicates"] = before - len(data)

    group = _near_duplicate_groups(data["text"])
    mixed = data.groupby(group)["label"].transform("nunique") > 1
    stats["conflicting_rows"] = int(mixed.sum())
    data, group = data[~mixed], group[~mixed.to_numpy()]
    before = len(data)
    data = data[~pd.Series(group, index=data.index).duplicated()]
    stats["near_duplicates"] = before - len(data)
    stats["rows"], stats["scam"] = len(data), int(data["label"].sum())
    return data.reset_index(drop=True), stats


def _near_duplicate_groups(text: pd.Series) -> np.ndarray:
    matrix = TfidfVectorizer(analyzer=terms, min_df=2, max_df=0.2, sublinear_tf=True, dtype=np.float32).fit_transform(text)
    blocks = []
    for start in range(0, matrix.shape[0], 1000):
        similar = matrix[start : start + 1000] @ matrix.T
        similar.data[similar.data < NEAR_DUPLICATE] = 0
        similar.eliminate_zeros()
        blocks.append(similar)
    from scipy.sparse import vstack

    return connected_components(vstack(blocks), directed=False)[1]


def split(data: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    train, rest = train_test_split(data, test_size=0.30, stratify=data["label"], random_state=SEED)
    validation, test = train_test_split(rest, test_size=0.50, stratify=rest["label"], random_state=SEED)
    return train, validation, test
