import assert from 'node:assert/strict';
import { key } from '../fractions.mjs';
import { analyze, strategies } from '../model.mjs';

const operands = [];
for (let d = 2; d <= 12; d += 1) {
  for (let n = 1; n < d; n += 1) operands.push([n, d]);
}

const candidates = [[7, 8], [1, 3], [3, 4], [1, 7], [4, 7], [0, 1]];
const oneOutside = { correct: 0, wrong: 0, abstained: 0 };
const mixed = { recommended: 0, abstained: 0 };
const multiplies = { recommended: 0, abstained: 0 };

function recommendation(history) {
  return analyze(history).recommendation?.id;
}

for (const [index, left] of operands.entries()) {
  for (const right of operands.slice(index)) {
    const work = { left, right };
    for (const strategy of strategies) {
      const first = { ...work, answer: strategy.predict(work) };
      const second = analyze([first]).next;
      const predictions = new Set(strategies.map((other) => key(other.predict(second))));
      const outside = candidates.find((candidate) => !predictions.has(key(candidate)));
      const beforeRecovery = [first, { ...second, answer: outside }];
      assert.equal(recommendation(beforeRecovery), undefined);

      const third = analyze(beforeRecovery).next;
      const agreed = [...beforeRecovery, { ...third, answer: strategy.predict(third) }];
      assert.equal(recommendation(agreed), undefined);
      const fourth = analyze(agreed).next;
      const supportedReply = strategy.predict(fourth);

      const recovered = recommendation([...agreed, { ...fourth, answer: supportedReply }]);
      if (!recovered) oneOutside.abstained += 1;
      else if (recovered === strategy.id) oneOutside.correct += 1;
      else oneOutside.wrong += 1;

      const conflicting = strategies.map((other) => other.predict(fourth))
        .find((value) => key(value) !== key(supportedReply));
      assert.ok(conflicting);
      if (recommendation([...agreed, { ...fourth, answer: conflicting }])) mixed.recommended += 1;
      else mixed.abstained += 1;
    }

    const history = [];
    let question = work;
    for (let i = 0; i < 4; i += 1) {
      const { left: [a, b], right: [c, d] } = question;
      history.push({ ...question, answer: [a * c, b * d] });
      question = analyze(history).next;
    }
    if (recommendation(history)) multiplies.recommended += 1;
    else multiplies.abstained += 1;
  }
}

assert.equal(oneOutside.wrong, 0);
assert.equal(mixed.recommended, 0);
assert.equal(multiplies.recommended, 0);
console.log(JSON.stringify({ oneOutside, mixed, multiplies }, null, 2));
