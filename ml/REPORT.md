# Scam model: test report

Model version `emscad-2026-12-29`. Written by `ml/train.py --final`. These are the real numbers for the trained model alone; the website also uses hand-written rules, which are not measured here.

## Data

EMSCAD (Employment Scam Aegean Dataset), a public set of real job ads from 2012 to 2014, labelled by people. `fraudulent = 1` is `scam` and `0` is `genuine`. We did not collect it.

| Step | Rows |
|---|---|
| Raw ads | 17,880 (866 scams) |
| Removed: too short | 7 |
| Removed: exact copies | 2,064 |
| Removed: near copies (similarity of 0.9 or more) | 2,912 |
| Removed: near copies with opposite labels | 21 |
| **Used** | **12,876** (549 scams, 4.3%) |

Copies were removed before splitting.

| Split | Ads | Scams |
|---|---|---|
| Train | 9,013 | 384 |
| Validation | 1,931 | 82 |
| Test | 1,932 | 83 |

## Settings

TF-IDF on single words and pairs (5,000 terms) with balanced logistic regression, C=1. Settings and thresholds came from the validation set only.

| C | Validation average precision, full ads | First 80 words |
|---|---|---|
| 0.3 | 0.527 | 0.499 |
| 1 | 0.546 | 0.514 |
| 3 | 0.553 | 0.522 |
| 10 | 0.548 | 0.521 |

- Low threshold **0.3639**: 90% of genuine validation ads score below it.
- High threshold **0.9444**: at least 90% of validation ads above it were scams.
- The company profile column was left out, because it is mostly empty for scams and our form has no such field.
- Subject words such as "petroleum" and "gas" were left out, because the model held back genuine ads in those fields.

## Test results

The test set was scored once, after every choice was made.

| Threshold and text | Precision | Recall | F1 | Scams caught | Genuine ads flagged |
|---|---|---|---|---|---|
| Low (held for changes), first 80 words | 26.8% | 73.5% | 0.392 | 61 of 83 | 167 of 1849 |
| High (blocked), first 80 words | 92.9% | 15.7% | 0.268 | 13 of 83 | 1 of 1849 |
| Low (held for changes), full ad | 30.0% | 77.1% | 0.432 | 64 of 83 | 149 of 1849 |
| High (blocked), full ad | 100.0% | 10.8% | 0.196 | 9 of 83 | 0 of 1849 |

Average precision: 0.594 on the first 80 words, 0.612 on full ads. ROC AUC: 0.900 and 0.915.

### Confusion matrix: low threshold, first 80 words

| | Predicted scam | Predicted genuine |
|---|---|---|
| **Scam** | 61 | 22 |
| **Genuine** | 167 | 1682 |

### Confusion matrix: high threshold, first 80 words

| | Predicted scam | Predicted genuine |
|---|---|---|
| **Scam** | 13 | 70 |
| **Genuine** | 1 | 1848 |

## Ten test mistakes

Contact details, links, money and numbers are masked.

| Type | Score | Start of the ad |
|---|---|---|
| Genuine, but held or blocked | 0.94 | data entry clerk specialist data entry clerk specialist serves to support the director of operatuions within the administrative or other areas as ... |
| Genuine, but held or blocked | 0.90 | senior ibm portal developer required for qatar greetings from vam systems.....vam systems is a business consulting, it solutions and services company with ... |
| Genuine, but held or blocked | 0.89 | urgent requirement : sr help desk /technical support engineer greetings from vam systems.....vam systems is a business consulting, it solutions and services ... |
| Genuine, but held or blocked | 0.86 | administrative assistant normal # false false false en-us x-none x-none /* style definitions */ tokurl {mso-style-name:"table normal";mso-tstyle-rowband-size:#;mso-tstyle-colband-size:#;mso-style-noshow:yes;mso-style-priority:#;mso-style-parent:"";mso-padding-alt:#in #.#pt #in #.#pt;mso-para-margin:#in;mso-para-margin-bottom:.#pt;mso-pagination:widow-orphan;font-size:#.#pt;font-family:"times new roman","serif";}mrsi ... |
| Genuine, but held or blocked | 0.86 | part time administrative assistant a top retail real estate investment broker is seeking a part time administrative assistant (#-#hrs a week, tokmoney ... |
| Scam, but missed | 0.01 | seo analysis seeking an seo analyst to drive traffic from organic search. the ideal candidate will be extremely detail oriented with seo ... |
| Scam, but missed | 0.02 | ninestone this group will be focused on two parts: helping to increase the sites social media strategy and conducting research on various ... |
| Scam, but missed | 0.03 | accountant we are an innovative and fast growing internet technology company looking to add to our accounting team. the accountant will be ... |
| Scam, but missed | 0.05 | lead software engineer - web do you want to help improve the lives of farmers and help protect our countrys food supply? ... |
| Scam, but missed | 0.09 | operating room registered nurses apply using below link tokurl growing in leadership.excelling in care.hackensackumc mountainside is a growing acute care hospital dedicated ... |

## Limits

- The test set has only 83 scams, so each result could easily move by several points.
- The ads are old, mostly from the US and UK, and in English. The model has not been tested on Indian, Hinglish or WhatsApp messages, where the rules do most of the work.
- The ads are job posts, not chats, so scores for short messages are less reliable.
- The model misses scams. A low score is not proof that a post is genuine.
