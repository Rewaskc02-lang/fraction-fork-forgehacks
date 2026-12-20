import { add, key, parseFraction } from '../fractions.mjs';
import { strategies } from '../model.mjs';

function countsFor(result, problem) {
  if (!result.has(problem)) {
    result.set(problem, {
      responses: 0, unrecognizedFormat: 0, correct: 0, wrong: 0,
      oneModelMatch: 0, severalModelMatches: 0, noModelMatch: 0,
      outsideModelEqualsProduct: 0,
    });
  }
  return result.get(problem);
}

let input = '';
for await (const chunk of process.stdin) input += chunk;
const summary = new Map();
const fractionOnly = process.argv.includes('--fraction-only');

for (const { problem, answer, count } of JSON.parse(input)) {
  const entry = countsFor(summary, problem);
  entry.responses += count;
  let response;
  try {
    if (fractionOnly && !/^\d{1,3}(?:\s*\/\s*\d{1,3})?$/.test(answer ?? '')) {
      throw new Error('Original format only');
    }
    response = key(parseFraction(answer ?? ''));
  } catch {
    entry.unrecognizedFormat += count;
    continue;
  }
  const [left, right] = problem.split('+').map((operand) => parseFraction(operand, { operand: true }));
  if (response === key(add(left, right))) {
    entry.correct += count;
    continue;
  }

  entry.wrong += count;
  const matches = strategies.filter((strategy) => key(strategy.predict({ left, right })) === response);
  if (matches.length === 1) entry.oneModelMatch += count;
  if (matches.length > 1) entry.severalModelMatches += count;
  if (matches.length === 0) {
    entry.noModelMatch += count;
    const product = key([left[0] * right[0], left[1] * right[1]]);
    if (response === product) entry.outsideModelEqualsProduct += count;
  }
}

console.log(JSON.stringify(Object.fromEntries(summary), null, 2));
