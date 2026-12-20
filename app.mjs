import { add, commonUnits, key, parseFraction } from './fractions.mjs';

const element = (id) => document.getElementById(id);
const workForm = element('work-form');
const probe = element('probe-body');
const samplePreview = probe.innerHTML;
const interpretation = element('interpretation');
const lesson = document.querySelector('.ledger');
const errorBanner = element('model-error');
const modelStatus = element('model-status');
let model;
let history = [];
let isSample = true;
let result;

const fraction = ([n, d]) => `<span class="fraction" aria-label="${d === 1 ? n : `${n} over ${d}`}">${d === 1 ? n : `<span>${n}</span><span>${d}</span>`}</span>`;
const equation = ({ left, right }) => `${fraction(left)} <span>+</span> ${fraction(right)}`;

async function loadModel() {
  try {
    if (new URLSearchParams(location.search).has('model-off')) {
      throw new Error('Model disabled for testing');
    }
    model = await import('./model.mjs');
    errorBanner.hidden = true;
  } catch {
    errorBanner.textContent = 'Reasoning model unavailable. You can still check the sum and see the fraction strips. Reload the page to try the model again.';
    errorBanner.hidden = false;
  }
}

function read(input, errors, options) {
  input.removeAttribute('aria-invalid');
  try {
    return parseFraction(input.value, options);
  } catch (error) {
    errors.push({ input, message: error.message });
    return null;
  }
}

function showError(errors, errorElement) {
  errorElement.textContent = errors[0]?.message ?? '';
  if (!errors.length) return false;
  errors.forEach(({ input }) => input.setAttribute('aria-invalid', 'true'));
  errors[0].input.focus();
  return true;
}

function reset(sample) {
  history = [];
  result = null;
  isSample = sample;
  element('case-type').textContent = sample ? 'Sample case' : 'Your case';
  element('probe-count').textContent = '';
  element('work-error').textContent = '';
  const values = sample ? ['1/4', '2/4', '3/8'] : ['', '', ''];
  ['left', 'right', 'answer'].forEach((name, i) => {
    const field = workForm.elements[name];
    field.value = values[i];
    field.removeAttribute('aria-invalid');
  });
  element('strips').hidden = true;
  probe.innerHTML = sample ? samplePreview : '<p>Enter the pupil’s work and select <strong>Read the answer</strong> to find a follow-up.</p>';
  lesson.hidden = true;
  modelStatus.textContent = '';
  workForm.elements.left.focus();
}

function showStrips({ left, right, answer }) {
  const total = add(left, right);
  const { units, left: first, right: second } = commonUnits(left, right);
  const issued = key(answer) === key(total);
  // Each row keeps the scale of one whole even when the sum spills into a second whole.
  const whole = (offset) => {
    const width = (count) => `${Math.max(0, Math.min(units, count)) / units * 100}%`;
    const green = Math.max(0, Math.min(units, first - offset));
    const yellow = Math.min(units, Math.max(0, first + second - offset)) - green;
    return `<div class="strip" aria-hidden="true" style="--unit:${100 / units}%;--first:${width(green)};--second:${width(yellow)}"><i></i></div>`;
  };
  const container = element('strips');
  container.hidden = false;
  container.innerHTML = `<div class="strip-head"><h3>Check with equal pieces</h3><strong>${equation({ left, right })} = ${fraction(total)}</strong></div>
    ${whole(0)}${first + second > units ? whole(units) : ''}
    <p>${first} of ${units} + ${second} of ${units} = ${first + second} pieces of size 1/${units}. ${issued ? 'The written answer is equivalent to the sum.' : ''}</p>`;
}

function renderInterpretation() {
  const { ranking, recommendation, caution } = result;
  let heading = 'The strategies still overlap';
  let explanation = 'Collect another response. Ask the pupil to show how they chose the denominator.';
  if (history.length === 1) {
    const matches = ranking.filter((item) => key(item.predict(history[0])) === key(history[0].answer));
    heading = matches.length > 1 ? 'One answer fits several strategies' : 'One answer is a starting point';
    explanation = matches.length > 1
      ? 'Ask the follow-up and listen for how the pupil chose the denominator.'
      : 'A follow-up helps check whether the pupil uses the same reasoning on a different problem.';
  }
  if (caution) {
    heading = caution === 'unmatched' ? 'An answer falls outside the model' : 'The answers point in different directions';
    explanation = 'Ask the pupil to draw or explain their steps. A single strategy may not explain the work you have.';
  }
  if (recommendation) {
    heading = recommendation.lesson;
    explanation = recommendation.prompt;
  }
  lesson.hidden = false;
  modelStatus.textContent = heading;
  interpretation.innerHTML = `<div class="move"><h2 id="teaching-move" tabindex="-1">${heading}</h2><p>${explanation}</p></div>
    <details class="evidence"><summary>See how the answers fit each strategy</summary>
    <p>These scores compare four possible strategies for the work entered.</p>
    <div class="weights" aria-label="Relative model weights">${ranking.map((item) => {
      const percent = (item.probability * 100).toFixed(1);
      return `<div class="weight"><span>${item.name}</span><meter min="0" max="1" value="${item.probability}" aria-label="${item.name} model weight"></meter><strong>${percent}%</strong></div>`;
    }).join('')}</div></details>`;
}

function renderProbe() {
  const { next, recommendation, ranking } = result;
  const count = history.length - 1;
  element('probe-count').textContent = count ? `${count} recorded` : '';
  const recorded = history.slice(1).map((item, i) =>
    `<li>${equation(item)} = ${fraction(item.answer)}${i === count - 1 ? ' <button type="button" data-undo>Undo last</button>' : ''}</li>`).join('');
  const list = count ? `<ol class="responses" aria-label="Recorded follow-up answers">${recorded}</ol>` : '';
  if (!next || recommendation || history.length >= 4) {
    probe.innerHTML = `${list}<a class="jump" href="#teaching-move">See the teaching move <span aria-hidden="true">↓</span></a>`;
    return;
  }
  const contenders = ranking.filter((item) => item.probability >= 0.35);
  const separates = contenders.length === 2
    && key(contenders[0].predict(next)) !== key(contenders[1].predict(next));
  const why = separates
    ? `Both explanations fit the first answer. Here, one gives <strong>${contenders[0].predict(next).join('/')}</strong> and the other gives <strong>${contenders[1].predict(next).join('/')}</strong>.`
    : 'Use this question to see if the same reasoning fits a new problem.';
  probe.innerHTML = `${list}<div class="question"><p>Ask the pupil to add</p><div class="probe-math equation">${equation(next)}</div></div><p class="why">${why}</p>
    <form id="followup-form" novalidate>
      <label for="followup">Pupil’s response</label>
      <div class="follow-row"><input id="followup" name="response" placeholder="e.g. 1/3" maxlength="12" aria-describedby="follow-error" required><button type="submit" class="primary">Record</button></div>
      <p id="follow-error" class="error" role="alert"></p>
    </form>
    ${isSample ? `<div class="sample-actions"><span>Or try a sample reply</span><div>${model.sampleResponses(next).map((value) =>
      `<button type="button" data-answer="${value.join('/')}">${value.join('/')}</button>`).join('')}</div></div>` : ''}
    <details class="gain"><summary>Why this question?</summary><p>Of the unused questions, this one does the best job of separating the likely strategies. Expected information gain is ${next.gain.toFixed(2)} bits.</p></details>`;
}

function refresh() {
  try {
    result = model.analyze(history);
    renderProbe();
    renderInterpretation();
  } catch {
    probe.innerHTML = '<p>The reasoning model could not finish. The checked sum is still available. Read the written answer again to restart the analysis.</p>';
    lesson.hidden = true;
    modelStatus.textContent = 'Analysis unavailable';
  }
}

workForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const errors = [];
  const left = read(workForm.elements.left, errors, { operand: true });
  const right = read(workForm.elements.right, errors, { operand: true });
  const answer = read(workForm.elements.answer, errors);
  if (showError(errors, element('work-error'))) return;
  const observation = { left, right, answer };
  history = [observation];
  showStrips(observation);
  await modelReady;
  if (history[0] !== observation) return;
  if (model) refresh();
  else {
    probe.innerHTML = '<p>Follow-up questions require the reasoning model. The checked sum is available in Written work.</p>';
    modelStatus.textContent = 'Analysis unavailable';
  }
  element('probe-heading').focus();
});

workForm.addEventListener('input', () => {
  const leftSample = isSample;
  isSample = false;
  element('case-type').textContent = 'Your case';
  if (!history.length && !leftSample) return;
  history = [];
  result = null;
  element('strips').hidden = true;
  element('probe-count').textContent = '';
  probe.innerHTML = '<p>Read the updated written answer to get a follow-up.</p>';
  lesson.hidden = true;
  modelStatus.textContent = '';
});

function record(answer) {
  history.push({ left: result.next.left, right: result.next.right, answer });
  refresh();
  const nextFocus = result?.recommendation ? element('teaching-move') : element('probe-heading');
  nextFocus?.focus();
}

probe.addEventListener('submit', (event) => {
  event.preventDefault();
  const errors = [];
  const answer = read(event.target.elements.response, errors);
  if (!showError(errors, element('follow-error'))) record(answer);
});

probe.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button?.dataset.answer) record(parseFraction(button.dataset.answer));
  if (button?.hasAttribute('data-undo')) {
    history.pop();
    refresh();
    element('probe-heading').focus();
  }
});

element('new-case').addEventListener('click', () => reset(false));
element('load-example').addEventListener('click', () => reset(true));
const modelReady = loadModel();
