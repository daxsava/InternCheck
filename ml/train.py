"""Trains the scam model and exports it for the website.

  python ml/train.py           choose settings and thresholds on the validation set
  python ml/train.py --final   the same, then score the test set once and write every output
"""

import argparse
import json
from datetime import date
from pathlib import Path

import numpy as np
from joblib import Parallel, delayed
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, confusion_matrix, precision_recall_fscore_support, roc_auc_score

import data
from clean import clean, terms

ROOT = Path(__file__).parent.parent
OUT = ROOT / "src/lib/detector"
VOCABULARY = 5000
SHORT_WORDS = 80  # About the length of a student's post. Full ads average nearly 400 words.
STRENGTHS = [0.3, 1, 3, 10]
TOLERANCE = 0.01  # With 82 validation scams, smaller differences are noise, so the simplest model wins.
HIGH_PRECISION = 0.90  # Of the validation ads above the high threshold, at least this share are scams.
GENUINE_PASS_RATE = 0.90  # This share of genuine validation ads falls below the low threshold.
# Subject words are never learned. EMSCAD has many fake oil-and-gas ads, so without this the model
# holds back genuine petroleum and engineering posts because of the field they are in.
SUBJECT_WORDS = set("""
engineering engineer engineers mechanical electrical electronics civil chemical petroleum oil gas offshore onshore
drilling reservoir pipeline refinery rig marine subsea vessel vessels energy power solar plant plants mining
automotive structural instrumentation ux ui software hardware
""".split())


def learnable(term_list):
    return [t for t in term_list if not SUBJECT_WORDS.intersection(t.split(" "))]


def shorten(text: str) -> str:
    return " ".join(text.split()[:SHORT_WORDS])


def fit(train_terms, labels, strength):
    vectoriser = TfidfVectorizer(analyzer=list, max_features=VOCABULARY, min_df=2, sublinear_tf=True)
    model = LogisticRegression(C=strength, class_weight="balanced", max_iter=2000)
    model.fit(vectoriser.fit_transform(train_terms), labels)
    return vectoriser, model


def score(fitted, texts):
    vectoriser, model = fitted
    return model.predict_proba(vectoriser.transform([terms(t) for t in texts]))[:, 1]


def choose_thresholds(labels, scores):
    """Validation scores only. Full and short versions are used together."""
    low = float(np.quantile(scores[labels == 0], GENUINE_PASS_RATE))
    order = np.argsort(-scores)
    precision = np.cumsum(labels[order]) / np.arange(1, len(order) + 1)
    good = np.flatnonzero(precision >= HIGH_PRECISION)
    if len(good) == 0:
        raise SystemExit("No threshold reaches the required precision")
    return round(low, 4), round(float(scores[order][good[-1]]), 4)


def metrics(labels, scores, threshold):
    flagged = scores >= threshold
    p, r, f, _ = precision_recall_fscore_support(labels, flagged, average="binary", zero_division=0)
    tn, fp, fn, tp = confusion_matrix(labels, flagged, labels=[0, 1]).ravel()
    return {"precision": float(p), "recall": float(r), "f1": float(f), "tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)}


def main(final: bool):
    dataset, stats = data.load()
    train, validation, test = data.split(dataset)
    y_train, y_val = train["label"].to_numpy(), validation["label"].to_numpy()

    # Each training ad is used in full and cut short, so the model also learns from short text.
    train_terms = [learnable(terms(t)) for t in train["text"]] + [learnable(terms(shorten(t))) for t in train["text"]]
    y_both = np.concatenate([y_train, y_train])
    val_full, val_short = list(validation["text"]), [shorten(t) for t in validation["text"]]

    def attempt(strength):
        fitted = fit(train_terms, y_both, strength)
        full, short = score(fitted, val_full), score(fitted, val_short)
        return strength, fitted, full, short, average_precision_score(y_val, full), average_precision_score(y_val, short)

    tried = Parallel(n_jobs=4)(delayed(attempt)(c) for c in STRENGTHS)
    for c, _, _, _, a, b in tried:
        print(f"C={c}: validation average precision {a:.3f} full, {b:.3f} short")
    best = max((t[4] + t[5]) / 2 for t in tried)
    strength, fitted, full, short, _, _ = min((t for t in tried if (t[4] + t[5]) / 2 >= best - TOLERANCE), key=lambda t: t[0])
    low, high = choose_thresholds(np.concatenate([y_val, y_val]), np.concatenate([full, short]))
    vectoriser, model = fitted
    single_words = {t for t in vectoriser.vocabulary_ if " " not in t} | SUBJECT_WORDS
    known = [np.mean([w in single_words for w in terms(t) if " " not in w] or [0]) for t in val_short]
    min_known = round(float(np.quantile(known, 0.01)), 2)
    print(f"Chosen C={strength}, low={low}, high={high}, min known share={min_known}")
    for name, s in [("full", full), ("short", short)]:
        print(name, "low", metrics(y_val, s, low), "\n     high", metrics(y_val, s, high))

    names = vectoriser.get_feature_names_out()
    ranked = np.argsort(model.coef_[0])
    print("scam terms:", ", ".join(names[ranked[-40:][::-1]]))
    print("genuine terms:", ", ".join(names[ranked[:30]]))
    exported = {
        "version": f"emscad-{date.today().isoformat()}",
        "sublinearTf": True,
        "thresholds": {"low": low, "high": high, "minKnownShare": min_known},
        "intercept": float(model.intercept_[0]),
        "neutralWords": sorted(SUBJECT_WORDS),
        "terms": list(names),
        "idf": [float(x) for x in vectoriser.idf_],
        "weights": [float(x) for x in model.coef_[0]],
    }
    if not final:
        (ROOT / ".venv/model.preview.json").write_text(json.dumps(exported))
        return

    (OUT / "model.json").write_text(json.dumps(exported, ensure_ascii=False, separators=(",", ":")), "utf-8")
    parity = json.loads((ROOT / "ml/parity_texts.json").read_text("utf-8"))
    scores = score(fitted, [clean(t) for t in parity])
    rows = [{"text": t, "cleaned": clean(t), "score": float(s)} for t, s in zip(parity, scores)]
    (OUT / "parity.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), "utf-8")

    y_test = test["label"].to_numpy()
    results = {}
    for name, texts in [("full", list(test["text"])), ("short", [shorten(t) for t in test["text"]])]:
        s = score(fitted, texts)
        results[name] = {"low": metrics(y_test, s, low), "high": metrics(y_test, s, high),
                         "averagePrecision": float(average_precision_score(y_test, s)), "rocAuc": float(roc_auc_score(y_test, s))}
        if name == "short":
            short_scores = s
    summary = {"version": exported["version"], "dataset": stats, "thresholds": exported["thresholds"], "strength": strength,
               "splits": {n: {"rows": len(d), "scam": int(d["label"].sum())} for n, d in [("train", train), ("validation", validation), ("test", test)]},
               "test": results}
    (OUT / "metrics.json").write_text(json.dumps(summary, indent=2) + "\n", "utf-8")

    from report import write_report

    write_report(summary, test, short_scores, [(c, a, b) for c, _, _, _, a, b in tried], ROOT / "ml/REPORT.md", shorten)
    print(json.dumps(results, indent=1))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--final", action="store_true", help="score the test set and write every output")
    main(parser.parse_args().final)
