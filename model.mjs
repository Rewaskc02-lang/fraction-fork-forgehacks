import { add, key, problemKey } from './fractions.mjs';

const OTHER = 'other';
const SLIP = 0.14;

export const strategies = [
  {
    id: 'combine',
    name: 'Adds tops and bottoms',
    predict: ({ left: [a, b], right: [c, d] }) => [a + c, b + d],
    lesson: 'Keep the unit fixed',
    prompt: 'Show both addends as pieces of the same-sized whole. Ask whether putting pieces together changes the size of each piece. Then count pieces of the same size.',
  },
  {
    id: 'average',
    name: 'Finds the average',
    predict: ({ left, right }) => {
      const [n, d] = add(left, right);
      return [n, d * 2];
    },
    lesson: 'Compare the sum and the midpoint',
    prompt: 'Place both addends on a number line. Mark the midpoint, then make a jump from the first addend by the length of the second. Ask which mark represents a total.',
  },
  {
    id: 'largest',
    name: 'Keeps the larger denominator',
    predict: ({ left: [a, b], right: [c, d] }) => [a + c, Math.max(b, d)],
    lesson: 'Rename the pieces first',
    prompt: 'Ask the pupil to show how many smaller pieces fit inside a larger piece. Rename both addends in those smaller units before joining them.',
  },
  {
    id: 'common',
    name: 'Uses a common unit',
    predict: ({ left, right }) => add(left, right),
    lesson: 'Ask for a justification',
    prompt: 'Ask the pupil to show why the pieces have equal size and to explain how the model shows the sum.',
  },
];

const problem = (a, b, c, d) => ({ left: [a, b], right: [c, d] });
const bank = [
  problem(1, 2, 1, 4), problem(1, 3, 1, 3), problem(1, 3, 1, 6),
  problem(2, 3, 1, 3), problem(2, 5, 1, 5), problem(1, 4, 1, 8),
  problem(1, 2, 1, 6), problem(1, 3, 2, 5), problem(3, 4, 2, 3),
  problem(2, 3, 3, 4), problem(1, 4, 3, 4), problem(1, 5, 1, 10),
];

export const example = { ...problem(1, 4, 2, 4), answer: [3, 8] };

function responseModel(question) {
  const predictions = strategies.map(({ predict }) => key(predict(question)));
  const outcomes = [...new Set(predictions), OTHER];
  const chance = (i, outcome) =>
    outcome === predictions[i] ? 1 - SLIP : SLIP / (outcomes.length - 1);
  return { predictions, outcomes, chance };
}

const sum = (values) => values.reduce((total, value) => total + value, 0);
const entropy = (p) => -sum(p.map((x) => x ? x * Math.log2(x) : 0));
const normalize = (values) => {
  const total = sum(values);
  if (!Number.isFinite(total) || total <= 0) throw new Error('Invalid model state');
  return values.map((value) => value / total);
};

export function informationGain(prior, question) {
  const { outcomes, chance } = responseModel(question);
  let expectedEntropy = 0;
  for (const outcome of outcomes) {
    const joint = prior.map((p, i) => p * chance(i, outcome));
    const probability = sum(joint);
    if (probability) expectedEntropy += probability * entropy(normalize(joint));
  }
  return entropy(prior) - expectedEntropy;
}

export function analyze(history) {
  let posterior = strategies.map(() => 1 / strategies.length);
  let sharedMatches = strategies.map((_, i) => i);
  let unmatched = false;
  const seen = new Set();

  for (const observation of history) {
    const id = problemKey(observation);
    if (seen.has(id)) throw new Error('Each question can count once.');
    seen.add(id);
    const { predictions, chance } = responseModel(observation);
    const response = key(observation.answer);
    if (!predictions.includes(response)) {
      unmatched = true;
      continue;
    }
    sharedMatches = sharedMatches.filter((i) => predictions[i] === response);
    posterior = normalize(posterior.map((p, i) => p * chance(i, response)));
  }

  const ranking = strategies.map((strategy, i) => ({ ...strategy, probability: posterior[i] }));
  ranking.sort((a, b) => b.probability - a.probability);

  const questions = bank.filter((question) => !seen.has(problemKey(question)))
    .map((question) => ({ ...question, gain: informationGain(posterior, question) }))
    .sort((a, b) => Math.abs(a.gain - b.gain) < 1e-9 ? 0 : b.gain - a.gain);

  const top = ranking[0];
  const supported = history.length >= 2 && sharedMatches.length === 1 && !unmatched
    && top.probability >= 0.8;
  return {
    ranking,
    next: questions[0] ?? null,
    recommendation: supported ? top : null,
    caution: unmatched ? 'unmatched' : sharedMatches.length === 0 ? 'mixed' : null,
  };
}

export function sampleResponses(question) {
  const examples = strategies.map(({ predict }) => predict(question));
  return examples.filter((value, i) => examples.findIndex((other) => key(other) === key(value)) === i);
}
