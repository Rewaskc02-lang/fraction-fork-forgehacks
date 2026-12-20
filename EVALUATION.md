# Does the next question build on the pupil’s work?

## Check against published student responses

The open data accompanying [Braithwaite and colleagues’ 2025 study](https://onlinelibrary.wiley.com/doi/10.1111/cogs.70065) contains two open-response fraction-addition questions answered by 120 children, mostly in grades 6–8. We evaluated all 240 recorded answers on those two items. The check informed support for decimal and mixed-number replies. Only aggregate counts are included in the project.

| Open-response item | Parsed with original input | Parsed with expanded input | Parsed wrong answers | Wrong answers matching at least one current strategy |
| --- | ---: | ---: | ---: | ---: |
| 2/5 + 1/2 | 111 / 120 | 117 / 120 | 36 | 21 |
| 3/6 + 2/6 | 116 / 120 | 118 / 120 | 19 | 13 |
| **Total** | **227 / 240** | **235 / 240** | **55** | **34** |

Of the 34 wrong answers the model could match, **13 fit more than one strategy**. The remaining **21 of the 55 parsed wrong answers** matched none of the modeled strategies. Five replies still fell outside the accepted input format. A numerical match can suggest a question to ask. The study does not label the reasoning for these individual open responses or show how pupils would answer Fraction Fork’s follow-up.

To reproduce, download the [study’s R data file](https://osf.io/download/65f879e43abfb302f88b85e6/) from the [public material](https://osf.io/hdb3z/). Use Python with `rdata==1.1.0` for extraction. The model evaluation uses Node.

```sh
python tests/extract-research-counts.py ParamIndivDiffsFraDec.RData | node tests/audit-research-responses.mjs
python tests/extract-research-counts.py ParamIndivDiffsFraDec.RData | node tests/audit-research-responses.mjs --fraction-only
```

The input file used for this report has SHA-256 `7c9bfbd860df7856ee6af5433bf6edcdc3a30c3773ba0ae83200b210615315d7`. The runtime app uses no study records or data-reader dependencies.

The fraction strips and teaching prompts use common units, equivalent fractions, and number-line representations. These choices align with recommendations in the [What Works Clearinghouse guide to fractions instruction](https://ies.ed.gov/ncee/wwc/practiceguide/15), which also describes separately adding numerators and denominators as a common error. The guide evaluates teaching practices. Evaluation of Fraction Fork’s effect on learning remains open.

## Simulated stress test

`node tests/stress-test-follow-ups.mjs` checks what happens when pupils’ replies depart from the model. It tests each of the four modeled strategies for a single unusual reply and for conflicting evidence. It also checks repeated multiplication replies on each of the 2,211 starting problems described below.

| Simulated case | Result |
| --- | --- |
| One outside-model reply, then two replies that both isolate the original strategy | 8,844 / 8,844 gave a tentative matching teaching move after corroboration |
| One outside-model reply followed by conflicting strategy evidence | 8,844 / 8,844 withheld a strategy-specific teaching move |
| The pupil repeatedly multiplies when asked to add | 2,211 / 2,211 withheld a strategy-specific teaching move |

The script uses deterministic responses. It tests the safeguards under these scenarios and does not estimate how often children change strategies or make slips.

## Fixed-bank comparison

A useful follow-up can test a different prediction while keeping the fractions recognizable. The original version ranked a fixed bank of twelve questions. The update also creates questions using denominators present in the pupil’s work. It still ranks by expected information gain. If questions tie, it chooses one that uses more of the same denominators.

For example, after **1/7 + 1/11 = 2/18**, the original version asked **1/2 + 1/4**. The revised version can keep sevenths and elevenths while changing the numerator. The recorded demo still starts from **1/4 + 2/4 = 3/8**, asks **1/2 + 1/4**, and gives the same teaching responses for **2/6**, **3/8**, and **7/8**.

## Results

We paired the 66 positive proper fractions written with denominators from 2 to 12. This yielded 2,211 first questions, including equal operands and unreduced forms. Each of the four modeled strategies supplied an initial answer and then answered the selected follow-up according to its own prediction. This gave 8,844 simulations. Some generated the same initial answer because strategies can overlap. The baseline used the same scoring and inference with the original twelve-question bank.

| Metric | Original bank | Revised selection |
| --- | ---: | ---: |
| Follow-up reuses at least one original denominator | 1,028 / 8,844 (11.6%) | 8,844 / 8,844 (100%) |
| Both follow-up denominators occur in the original question | 8 / 8,844 (0.1%) | 7,688 / 8,844 (86.9%) |
| Teaching move matches the simulated strategy after one follow-up | 8,844 / 8,844 | 8,844 / 8,844 |

Expected information gain matched the baseline within numerical tolerance in all 8,844 simulations.

## Reproduce and interpret

```sh
node tests/compare-follow-ups.mjs
```

These are synthetic simulations with no response slips. They test which questions the model chooses and whether it can tell apart strategies it already represents. Denominator reuse measures continuity with the written problem. It does not establish that a question is easier for pupils or improves classroom outcomes. Separate regression tests cover conflicting answers, replies outside the model, and missing model files.
