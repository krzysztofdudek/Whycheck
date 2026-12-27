import assert from 'node:assert/strict';
import { test } from 'node:test';
import { overrule } from '../../src/commands/overrule.ts';
import { review } from '../../src/commands/review.ts';
import type { Answers } from '../doubles/answers.ts';
import { answers, kindOf } from '../doubles/answers.ts';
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

test('the answers of an assistant are judged by the sentences, and a second helper confirms a finding', async () => {
  const now = carPark({ '.whycheck/questions/parking.yaml': 'at: src/fee.js#fee\nquestions: [How much?, And at night?]\n' });
  const functions = { 'src/fee.js#fee': (question: string) => (question === 'How much?' ? 'It is free.' : 'It costs 6 zł.') };
  const breaks = (confirm: string): Answers => (question) => (question.prompt.includes('It is free.') ? answers({ assistant: '{"breaks":true,"why":"an hour costs 6"}', confirm }) : answers())(question);
  const world = outside({ now, functions, answer: breaks('{"right":true}') });
  assert.match((await review(world, all)).text, /answer +parking: How much\?\n +why: +asked "How much\?": an hour costs 6/);
  const asked = world.asked.length;
  assert.equal((await review(world, all)).exit, 1);
  assert.equal(world.asked.length, asked);
  assert.equal((await review(outside({ now, functions, answer: breaks('{"right":false}') }), all)).exit, 0);
  assert.equal((await review(outside({ now, functions, answer: (question) => (kindOf(question) === 'confirm' ? null : breaks('')(question)) }), all)).exit, 2);
  await overrule(world, { where: 'parking: How much?', who: 'Ania', words: 'That is fine, the first hour is free there.' });
  const { text, exit } = await review(world, all);
  assert.equal(exit, 0, text);
});
