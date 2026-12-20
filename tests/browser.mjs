import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const base = process.env.APP_URL ?? 'http://127.0.0.1:8772/';
const output = process.env.ARTIFACT_DIR ?? '../review';
const browser = await chromium.launch();
await mkdir(output, { recursive: true });

async function readProbe(page) {
  return page.locator('.probe-math .fraction').evaluateAll((fractions) =>
    fractions.map((fraction) => [...fraction.children].map((part) => Number(part.textContent))));
}

const tests = [
  ['desktop, both branches, undo and equivalent entry', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    try {
      await page.goto(base);
      await page.screenshot({ path: `${output}/fraction-fork-start.png`, fullPage: true });
      await page.getByRole('button', { name: /Read the answer/ }).click();
      await page.getByRole('heading', { name: 'One answer fits several strategies' }).waitFor();
      const details = page.getByText('See how the answers fit each strategy', { exact: true });
      const scores = page.getByText('46.2%', { exact: true }).first();
      assert.equal(await scores.isVisible(), false);
      await details.click();
      await scores.waitFor();
      await details.click();
      await page.screenshot({ path: `${output}/fraction-fork-workspace.png`, fullPage: true });
      await page.getByRole('button', { name: '2/6', exact: true }).click();
      await page.getByRole('heading', { name: 'Keep the unit fixed' }).waitFor();
      await page.getByRole('button', { name: 'Undo last' }).click();
      await page.getByRole('button', { name: '3/8', exact: true }).click();
      await page.getByRole('heading', { name: 'Compare the sum and the midpoint' }).waitFor();
      await page.getByRole('button', { name: 'Undo last' }).click();
      await page.getByLabel('Pupil’s response').fill('1/3');
      await page.getByRole('button', { name: 'Record', exact: true }).click();
      await page.getByRole('heading', { name: 'Keep the unit fixed' }).waitFor();
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }],
  ['zero denominator preserves the probe and permits recovery', async () => {
    const page = await browser.newPage();
    try {
      await page.goto(base);
      await page.getByRole('button', { name: /Read the answer/ }).click();
      const response = page.getByLabel('Pupil’s response');
      await response.fill('2/0');
      await page.getByRole('button', { name: 'Record', exact: true }).click();
      await page.getByRole('alert').filter({ hasText: 'A denominator must be greater than zero.' }).waitFor();
      assert.equal(await response.getAttribute('aria-invalid'), 'true');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'followup');
      await response.fill('7/8');
      await page.getByRole('button', { name: 'Record', exact: true }).click();
      await page.getByRole('heading', { name: 'An answer falls outside the model' }).waitFor();
      assert.equal(await page.getByRole('heading', { name: 'Keep the unit fixed' }).count(), 0);
    } finally {
      await page.close();
    }
  }],
  ['custom follow-up keeps the written denominators', async () => {
    const page = await browser.newPage();
    try {
      await page.goto(base);
      await page.getByRole('button', { name: 'New case' }).click();
      await page.getByLabel('First fraction').fill('1/7');
      await page.getByLabel('Second fraction').fill('1/11');
      await page.getByLabel('Pupil’s answer').fill('2/18');
      await page.getByRole('button', { name: /Read the answer/ }).click();
      const addends = await readProbe(page);
      assert.deepEqual(addends.map(([, denominator]) => denominator).sort((a, b) => a - b), [7, 11]);

      const [left, right] = addends;
      await page.getByLabel('Pupil’s response')
        .fill(`${left[0] + right[0]}/${left[1] + right[1]}`);
      await page.getByRole('button', { name: 'Record', exact: true }).click();
      await page.getByRole('heading', { name: 'Keep the unit fixed' }).waitFor();
    } finally {
      await page.close();
    }
  }],
  ['accepts decimal and mixed-number answers through the existing fields', async () => {
    const page = await browser.newPage();
    try {
      await page.goto(base);
      await page.getByRole('button', { name: /Read the answer/ }).click();
      await page.getByLabel('Pupil’s response').fill('0.375');
      await page.getByRole('button', { name: 'Record', exact: true }).click();
      await page.getByRole('heading', { name: 'Compare the sum and the midpoint' }).waitFor();

      await page.getByRole('button', { name: 'New case' }).click();
      await page.getByLabel('First fraction').fill('3/4');
      await page.getByLabel('Second fraction').fill('2/3');
      await page.getByLabel('Pupil’s answer').fill('1 5/12');
      await page.getByRole('button', { name: /Read the answer/ }).click();
      await page.getByText(/The written answer is equivalent to the sum/).waitFor();
    } finally {
      await page.close();
    }
  }],
  ['offers tentative guidance only after two corroborations following an outside reply', async () => {
    const page = await browser.newPage();
    try {
      await page.goto(base);
      await page.getByRole('button', { name: /Read the answer/ }).click();
      const answer = page.getByLabel('Pupil’s response');
      const record = page.getByRole('button', { name: 'Record', exact: true });
      await answer.fill('7/8');
      await record.click();
      await page.getByRole('heading', { name: 'An answer falls outside the model' }).waitFor();
      for (let i = 0; i < 2; i += 1) {
        const [left, right] = await readProbe(page);
        await answer.fill(`${left[0] + right[0]}/${left[1] + right[1]}`);
        await record.click();
      }
      await page.getByRole('heading', { name: 'Keep the unit fixed' }).waitFor();
      await page.getByText(/Ask the pupil to explain the earlier reply as well/).waitFor();
    } finally {
      await page.close();
    }
  }],
  ['model file unavailable, sum remains available', async () => {
    const page = await browser.newPage();
    try {
      await page.route('**/model.mjs', (route) => route.abort());
      await page.goto(base);
      await page.getByRole('alert').filter({ hasText: 'Reasoning model unavailable' }).waitFor();
      await page.getByRole('button', { name: /Read the answer/ }).click();
      await page.getByRole('heading', { name: 'Check with equal pieces' }).waitFor();
      await page.getByText('1 of 4 + 2 of 4 = 3 pieces of size 1/4.').waitFor();
      assert.equal(await page.getByRole('button', { name: 'Record', exact: true }).count(), 0);
    } finally {
      await page.close();
    }
  }],
  ['responsive widths and mobile touch', async () => {
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try {
      await page.goto(base);
      await page.getByRole('button', { name: /Read the answer/ }).tap();
      await page.getByRole('button', { name: '3/8', exact: true }).tap();
      await page.getByRole('heading', { name: 'Compare the sum and the midpoint' }).waitFor();
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `Overflow at ${width}`);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: `${output}/fraction-fork-mobile.png`, fullPage: true });
    } finally {
      await context.close();
    }
  }],
  ['keyboard-only controls, focus and custom input', async () => {
    const page = await browser.newPage();
    try {
      await page.goto(base);
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip to workspace');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'main');
      for (let i = 0; i < 5; i += 1) await page.keyboard.press('Tab');
      assert.match(await page.evaluate(() => document.activeElement.textContent), /Read the answer/);
      await page.keyboard.press('Enter');
      await page.getByLabel('Pupil’s response').waitFor();
      assert.equal(await page.evaluate(() => document.activeElement.id), 'probe-heading');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'followup');
      await page.keyboard.type('2/6');
      await page.keyboard.press('Enter');
      await page.getByRole('heading', { name: 'Keep the unit fixed' }).waitFor();
      assert.equal(await page.evaluate(() => document.activeElement.id), 'teaching-move');
      await page.keyboard.press('Shift+Tab');
      assert.match(await page.evaluate(() => document.activeElement.textContent), /See the teaching move/);
      await page.keyboard.press('Shift+Tab');
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Undo last');
      await page.keyboard.press('Enter');
      await page.getByLabel('Pupil’s response').waitFor();
    } finally {
      await page.close();
    }
  }],
];

try {
  for (const [name, run] of tests) {
    await run();
    console.log(`PASS ${name}`);
  }
} finally {
  await browser.close();
}
