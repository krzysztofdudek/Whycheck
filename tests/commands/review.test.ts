import assert from 'node:assert/strict';
import { test } from 'node:test';
import { review } from '../../src/commands/review.ts';
import { answers } from '../doubles/answers.ts';
import { carPark, outside } from '../doubles/outside.ts';

const all = { base: null, full: false };

test('review reads whole files for what no run shows', async () => {
  const kept = JSON.stringify([{ n: 0, situation: 'Two people pay at once.', line: 'return hours * 6;' }]);
  assert.match((await review(outside({ now: carPark(), answer: answers({ kept }) }), all)).text, /broken +src\/fee\.js:2\n +why: +Two people pay at once\. The graph says: The first hour costs/);
  assert.equal((await review(outside({ now: carPark(), answer: answers({ kept, confirm: '{"right":false}' }) }), all)).exit, 0);
  const insides = JSON.stringify([{ what: 'keeps results', line: 'return hours * 6;' }]);
  assert.match((await review(outside({ now: carPark(), answer: answers({ insides }) }), all)).text, /unasked +src\/fee\.js:2\n +why: +keeps results; no sentence asks for it/);
});

test('review reads the code also when the first look finds something', async () => {
  const kept = JSON.stringify([{ n: 0, situation: 'Two people pay at once.', line: 'return hours * 6;' }]);
  const { text } = await review(outside({ now: carPark({ 'src/spare.js': 'export const spare = 1;\n' }), answer: answers({ kept }) }), all);
  assert.match(text, /unasked +src\/spare\.js#spare/);
  assert.match(text, /broken +src\/fee\.js:2/);
});

test('the answers of an assistant are judged by the sentences', async () => {
  const now = carPark({ '.whycheck/questions/parking.yaml': 'at: src/fee.js#fee\nquestions: [How much?]\n' });
  const functions = { 'src/fee.js#fee': () => 'It is free.' };
  assert.match((await review(outside({ now, functions, answer: answers({ assistant: '{"breaks":true,"why":"an hour costs 6"}' }) }), all)).text, /answer +parking\n +why: +asked "How much\?": an hour costs 6/);
  assert.equal((await review(outside({ now, functions, answer: answers() }), all)).exit, 0);
});
