import test from 'node:test';
import assert from 'node:assert/strict';
import { add, commonUnits, key, parseFraction, problemKey } from '../fractions.mjs';
import { analyze, example, informationGain, strategies } from '../model.mjs';

const response = (question, answer) => ({ ...question, answer: parseFraction(answer) });

test('recognizes equivalent fractions and retains the written operand', () => {
  assert.deepEqual(parseFraction(' 2 / 6 '), [2, 6]);
  assert.equal(key(parseFraction('2/6')), '1/3');
  assert.deepEqual(add([2, 6], [3, 4]), [13, 12]);
  assert.deepEqual(commonUnits([2, 6], [3, 4]), { units: 12, left: 4, right: 9 });
});

test('rejects zero denominators, out-of-range operands, and malformed text', () => {
  assert.throws(() => parseFraction('3/0'), /greater than zero/);
  assert.throws(() => parseFraction('5/4', { operand: true }), /proper fraction/);
  assert.throws(() => parseFraction('1/13', { operand: true }), /up to 12/);
  assert.throws(() => parseFraction('1/3 plus 2/3'), /Enter a fraction/);
});

test('reads decimal and mixed-number replies as exact fractions', () => {
  assert.deepEqual(parseFraction('0.375'), [3, 8]);
  assert.deepEqual(parseFraction('.5'), [1, 2]);
  assert.deepEqual(parseFraction('1 5/12'), [17, 12]);
  assert.throws(() => parseFraction('1 5/4'), /mixed number/);
  assert.throws(() => parseFraction('1 0/0'), /greater than zero/);
  assert.throws(() => parseFraction('0.75', { operand: true }), /Enter a fraction/);
});

test('keeps the collision ambiguous and chooses an informative probe', () => {
  const model = analyze([example]);
  assert.equal(model.ranking[0].probability, model.ranking[1].probability);
  assert.equal(model.recommendation, null);
  assert.deepEqual(model.next.left, [1, 2]);
  assert.deepEqual(model.next.right, [1, 4]);
  assert.ok(model.next.gain > 0.87);
  const tiePrior = [0.5, 0.5, 0, 0];
  assert.ok(informationGain(tiePrior, model.next) >
    informationGain(tiePrior, { left: [1, 3], right: [1, 3] }));
});

test('the same initial evidence produces different lessons for 2/6 and 3/8', () => {
  const { next } = analyze([example]);
  const combines = analyze([example, response(next, '2/6')]);
  const averages = analyze([example, response(next, '3/8')]);
  assert.equal(combines.recommendation.id, 'combine');
  assert.equal(averages.recommendation.id, 'average');
  assert.equal(combines.recommendation.probability, averages.recommendation.probability);
  assert.ok(combines.recommendation.probability > 0.95);
  assert.deepEqual(combines.ranking, analyze([example, response(next, '1/3')]).ranking);
});

test('abstains on an unmatched answer and keeps strategy weights intact', () => {
  const { next, ranking } = analyze([example]);
  const model = analyze([example, response(next, '7/8')]);
  assert.equal(model.recommendation, null);
  assert.equal(model.caution, 'unmatched');
  assert.deepEqual(model.ranking, ranking);
});

test('abstains when no single strategy predicts both observed answers', () => {
  const { next } = analyze([example]);
  const model = analyze([example, response(next, '3/4')]);
  assert.equal(model.recommendation, null);
  assert.equal(model.caution, 'mixed');
});

test('allows a tentative lesson after a single outside reply and two later corroborations', () => {
  const combine = strategies.find(({ id }) => id === 'combine');
  const history = [example, response(analyze([example]).next, '7/8')];
  for (let i = 0; i < 2; i += 1) {
    const result = analyze(history);
    assert.equal(result.recommendation, null);
    history.push({ ...result.next, answer: combine.predict(result.next) });
  }
  const result = analyze(history);
  assert.equal(result.recommendation.id, 'combine');
  assert.match(result.recommendation.prompt, /explain the earlier reply/);
});

test('still abstains when the later pattern conflicts or contains another outside reply', () => {
  const combine = strategies.find(({ id }) => id === 'combine');
  const average = strategies.find(({ id }) => id === 'average');
  const history = [example, response(analyze([example]).next, '7/8')];
  const third = analyze(history).next;
  history.push({ ...third, answer: combine.predict(third) });
  const fourth = analyze(history).next;
  const conflict = analyze([...history, { ...fourth, answer: average.predict(fourth) }]);
  const outside = analyze([...history, { ...fourth, answer: [12, 1] }]);
  assert.equal(conflict.recommendation, null);
  assert.equal(outside.recommendation, null);
});

test('selects a different useful probe for an unseen correct answer', () => {
  const custom = { left: [2, 7], right: [1, 7], answer: [3, 7] };
  const { next } = analyze([custom]);
  assert.notDeepEqual(next, analyze([example]).next);
  assert.ok([next.left[1], next.right[1]].includes(7), 'the follow-up should build on sevenths');
  const result = analyze([custom, response(next, key(add(next.left, next.right)))]);
  assert.equal(result.recommendation.id, 'common');
});

test('can ask a new question that keeps both of the original denominators', () => {
  const work = { left: [1, 7], right: [1, 11], answer: [2, 18] };
  const { next } = analyze([work]);
  assert.deepEqual([next.left[1], next.right[1]].sort((a, b) => a - b), [7, 11]);
  assert.notEqual(problemKey(next), problemKey(work));
});

test('prevents counting duplicate questions even when operands are reversed', () => {
  const reverse = { ...example, left: example.right, right: example.left };
  assert.throws(() => analyze([example, reverse]), /count once/);
});
