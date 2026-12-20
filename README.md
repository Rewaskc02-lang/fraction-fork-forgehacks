# Fraction Fork

Fraction Fork helps upper-elementary maths teachers choose a follow-up when several reasoning strategies could explain one written fraction answer. It uses a local probabilistic model to compare strategies and choose a question expected to clarify the pupil's thinking.

## Try the sample

Serve this directory from localhost with Python 3 and open the app at [localhost port 8772](http://127.0.0.1:8772/).

```sh
python3 -m http.server 8772 --bind 127.0.0.1
```

1. Select **Read the answer**. Both adding the tops and bottoms and finding the average explain the sample answer of **3/8**.
2. The model chooses **1/2 + 1/4** as a follow-up. Select **2/6** to see a lesson about fixed units.
3. Select **Undo last**, then **3/8** to see a different lesson about sums and midpoints.
4. Use **New case** to enter your own pair of positive proper fractions with denominators up to 12. Pupil responses can be nonnegative fractions, whole numbers, terminating decimals with up to three decimal places, or mixed numbers like `1 1/4`. For classroom use, enter the maths without names or other student identifiers.

Each teaching move comes with a plain-language prompt. Open **See how the answers fit each strategy** for the model scores.

## How the model works

The app represents four hypotheses about the strategy behind an answer. Each predicts a fraction exactly. Equivalent fractions share a response category. The engine starts from a uniform prior and performs a Bayesian update with each unique question. For each strategy, its predicted answer has likelihood 0.86. The remaining likelihood is split uniformly across other predicted answers and an outside category. The outside category has the same likelihood for every strategy, so an unrecognized answer leaves the relative weights unchanged.

The engine scores unused questions from twelve starting examples and additional questions built with denominators the pupil has used. For each question, it subtracts expected posterior entropy from current entropy. When questions tie within floating-point tolerance, it favors those that reuse more of the pupil’s denominators. The UI shows the leading strategies, makes the selected question available, and provides a reason for asking it. The solution strips use exact arithmetic independently of inference.

A targeted teaching move requires at least two distinct observations, one strategy that can explain the responses, and a model weight of at least 80%. After one reply outside the model, a tentative teaching move requires three agreeing observations, with two later replies each isolating the same strategy. The app still asks the teacher to inspect the earlier reply. Conflicting strategy evidence or a second reply outside the model keeps the model from recommending a specific lesson. The model uses hand-authored strategies, equal priors and an assumed slip rate. A published-data check measures which written answers it can handle. Fraction Fork’s learning impact has yet to be tested with teachers and pupils.

## Tests and recovery

```sh
npm test
npm install --no-save playwright@1.61.1
npx playwright install chromium
# In a separate terminal, run the local server above.
node tests/browser.mjs
```

The browser tests use a clean Chromium session and write screenshots to `../review` by default. Override the address with `APP_URL` and the artifact location with `ARTIFACT_DIR`. Visit [model disabled](http://127.0.0.1:8772/?model-off) to reproduce the visible recovery path. Reading written work still yields the sum and fraction strips. The browser suite also blocks the actual model file to check that path without the query flag.

[Evaluation results and reproduction steps](EVALUATION.md) cover a public study’s 240 written answers, the fixed-bank comparison, and the simulated stress test.

## Architecture and dependencies

- `fractions.mjs` represents fractions as integer pairs and builds common units.
- `model.mjs` defines the model, estimates information gain and recommends a question or a teaching move.
- `app.mjs` renders the workflow and handles validation and recovery.
- `index.html` and `style.css` supply the interface. The app uses built-in JavaScript and system fonts.
- Python's standard library serves the app locally. Node's standard test runner covers the model. Microsoft Playwright and Chromium handle browser tests and local screen recording. No hosted model, credentials, runtime dependencies, tracking, or data storage.

## Credits

Rewas Khatri is the solo ForgeHacks entrant and selected the project and scope through review. OpenAI Codex assisted with planning, implementation, test design and execution, documentation, and screen recording. The running app uses its own probabilistic model. The source was created during the December 2026 ForgeHacks build window. All worked examples are synthetic.
