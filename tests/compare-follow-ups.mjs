import assert from 'node:assert/strict';
import { problemKey } from '../fractions.mjs';
import { analyze, informationGain, starterQuestions, strategies } from '../model.mjs';

const operands = [];
for (let denominator = 2; denominator <= 12; denominator += 1) {
  for (let numerator = 1; numerator < denominator; numerator += 1) {
    operands.push([numerator, denominator]);
  }
}

function fixedBankProbe(posterior, firstQuestion) {
  const used = problemKey(firstQuestion);
  return starterQuestions.filter((question) => problemKey(question) !== used)
    .map((question) => ({ ...question, gain: informationGain(posterior, question) }))
    .sort((a, b) => Math.abs(a.gain - b.gain) < 1e-9 ? 0 : b.gain - a.gain)[0];
}

function totals() {
  return { oneOrMoreFamiliar: 0, bothFamiliar: 0, correctRecommendation: 0, abstention: 0, wrongRecommendation: 0 };
}

function measure(tally, first, probe, strategy) {
  const familiar = new Set([first.left[1], first.right[1]]);
  const retained = [probe.left[1], probe.right[1]].filter((denominator) => familiar.has(denominator)).length;
  if (retained >= 1) tally.oneOrMoreFamiliar += 1;
  if (retained === 2) tally.bothFamiliar += 1;

  const { recommendation } = analyze([first, { ...probe, answer: strategy.predict(probe) }]);
  if (!recommendation) tally.abstention += 1;
  else if (recommendation.id === strategy.id) tally.correctRecommendation += 1;
  else tally.wrongRecommendation += 1;
}

let firstQuestions = 0;
let simulatedCases = 0;
let greaterGain = 0;
const baseline = totals();
const revised = totals();

for (const [i, left] of operands.entries()) {
  for (const right of operands.slice(i)) {
    const firstQuestion = { left, right };
    firstQuestions += 1;
    for (const strategy of strategies) {
      const first = { ...firstQuestion, answer: strategy.predict(firstQuestion) };
      const { ranking, next } = analyze([first]);
      const posterior = strategies.map(({ id }) => ranking.find((item) => item.id === id).probability);
      const baselineNext = fixedBankProbe(posterior, first);

      assert.ok(next, 'a follow-up must be available');
      assert.notEqual(problemKey(next), problemKey(first));
      assert.ok(next.gain + 1e-9 >= baselineNext.gain, 'the revised question must preserve information gain');
      if (next.gain > baselineNext.gain + 1e-9) greaterGain += 1;

      measure(baseline, first, baselineNext, strategy);
      measure(revised, first, next, strategy);
      simulatedCases += 1;
    }
  }
}

console.log(JSON.stringify({ firstQuestions, simulatedCases, greaterGain, baseline, revised }, null, 2));
