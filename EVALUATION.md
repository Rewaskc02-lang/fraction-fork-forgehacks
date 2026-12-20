# Does the next question build on the pupil’s work?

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
