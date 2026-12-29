"""Writes ml/REPORT.md from the numbers train.py measured."""

import re

import numpy as np


def _excerpt(text: str) -> str:
    words = re.sub(r"[0-9]+", "#", text).split()[:22]
    return " ".join(words).replace("|", "/") + " ..."


def _row(name, m):
    return f"| {name} | {m['precision']:.1%} | {m['recall']:.1%} | {m['f1']:.3f} | {m['tp']} of {m['tp'] + m['fn']} | {m['fp']} of {m['fp'] + m['tn']} |"


def _matrix(m):
    return ["| | Predicted scam | Predicted genuine |", "|---|---|---|", f"| **Scam** | {m['tp']} | {m['fn']} |", f"| **Genuine** | {m['fp']} | {m['tn']} |"]


def write_report(summary, test, short_scores, tried, path, shorten):
    d, t, th = summary["dataset"], summary["test"], summary["thresholds"]
    labels = test["label"].to_numpy()
    wrong_genuine = [i for i in np.argsort(-short_scores) if labels[i] == 0 and short_scores[i] >= th["low"]][:5]
    missed = [i for i in np.argsort(short_scores) if labels[i] == 1 and short_scores[i] < th["low"]][:5]
    lines = [
        "# Scam model: test report", "",
        f"Model version `{summary['version']}`. Written by `ml/train.py --final`. These are the real numbers for the trained model alone; the website also uses hand-written rules, which are not measured here.", "",
        "## Data", "",
        "EMSCAD (Employment Scam Aegean Dataset), a public set of real job ads from 2012 to 2014, labelled by people. `fraudulent = 1` is `scam` and `0` is `genuine`. We did not collect it.", "",
        "| Step | Rows |", "|---|---|",
        f"| Raw ads | {d['raw_rows']:,} ({d['raw_scam']} scams) |",
        f"| Removed: too short | {d['too_short']:,} |", f"| Removed: exact copies | {d['exact_duplicates']:,} |",
        f"| Removed: near copies (similarity of 0.9 or more) | {d['near_duplicates']:,} |",
        f"| Removed: near copies with opposite labels | {d['conflicting_rows']:,} |",
        f"| **Used** | **{d['rows']:,}** ({d['scam']} scams, {d['scam'] / d['rows']:.1%}) |", "",
        "Copies were removed before splitting.", "", "| Split | Ads | Scams |", "|---|---|---|",
        *[f"| {name.capitalize()} | {s['rows']:,} | {s['scam']} |" for name, s in summary["splits"].items()], "",
        "## Settings", "",
        f"TF-IDF on single words and pairs (5,000 terms) with balanced logistic regression, C={summary['strength']}. Settings and thresholds came from the validation set only.", "",
        "| C | Validation average precision, full ads | First 80 words |", "|---|---|---|",
        *[f"| {c} | {a:.3f} | {b:.3f} |" for c, a, b in tried], "",
        f"- Low threshold **{th['low']}**: 90% of genuine validation ads score below it.",
        f"- High threshold **{th['high']}**: at least 90% of validation ads above it were scams.",
        "- The company profile column was left out, because it is mostly empty for scams and our form has no such field.",
        "- Subject words such as \"petroleum\" and \"gas\" were left out, because the model held back genuine ads in those fields.", "",
        "## Test results", "",
        "The test set was scored once, after every choice was made.", "",
        "| Threshold and text | Precision | Recall | F1 | Scams caught | Genuine ads flagged |", "|---|---|---|---|---|---|",
        _row("Low (held for changes), first 80 words", t["short"]["low"]), _row("High (blocked), first 80 words", t["short"]["high"]),
        _row("Low (held for changes), full ad", t["full"]["low"]), _row("High (blocked), full ad", t["full"]["high"]), "",
        f"Average precision: {t['short']['averagePrecision']:.3f} on the first 80 words, {t['full']['averagePrecision']:.3f} on full ads. ROC AUC: {t['short']['rocAuc']:.3f} and {t['full']['rocAuc']:.3f}.", "",
        "### Confusion matrix: low threshold, first 80 words", "", *_matrix(t["short"]["low"]), "",
        "### Confusion matrix: high threshold, first 80 words", "", *_matrix(t["short"]["high"]), "",
        "## Ten test mistakes", "", "Contact details, links, money and numbers are masked.", "",
        "| Type | Score | Start of the ad |", "|---|---|---|",
        *[f"| Genuine, but held or blocked | {short_scores[i]:.2f} | {_excerpt(test['text'].iloc[i])} |" for i in wrong_genuine],
        *[f"| Scam, but missed | {short_scores[i]:.2f} | {_excerpt(test['text'].iloc[i])} |" for i in missed], "",
        "## Limits", "",
        f"- The test set has only {summary['splits']['test']['scam']} scams, so each result could easily move by several points.",
        "- The ads are old, mostly from the US and UK, and in English. The model has not been tested on Indian, Hinglish or WhatsApp messages, where the rules do most of the work.",
        "- The ads are job posts, not chats, so scores for short messages are less reliable.",
        "- The model misses scams. A low score is not proof that a post is genuine.", "",
    ]
    path.write_text("\n".join(lines), "utf-8")
