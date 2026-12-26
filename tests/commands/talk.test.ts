import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agree } from '../../src/commands/agree.ts';
import { clash } from '../../src/commands/clash.ts';
import { diff } from '../../src/commands/diff.ts';
import { examples } from '../../src/commands/examples.ts';
import { explain } from '../../src/commands/explain.ts';
import { prime } from '../../src/commands/prime.ts';
import type { Question } from '../../src/ports/models.ts';
import { GRAPH, carPark, outside } from '../doubles/outside.ts';

const CONTRACT = { '.whycheck/contracts/parking.md': 'fee(hours) -> grosze' };
const READING = JSON.stringify({ already: [], changes: [{ sentence: 'price', area: 'parking', text: 'The first hour costs 5.00 zł.' }], against: [], effects: [{ area: 'parking', name: 'fee', args: [1] }], abuse: ['Many short stays.'], missing: [{ what: 'the second hour', propose: 'as today' }] });

function talker({ prompt, model }: Question): string {
  if (prompt.includes('one word, yes or no')) return /\nThanks!\n/.test(prompt) ? 'no' : 'yes';
  if (prompt.includes('Hold these words')) { assert.match(model, /sonnet/); return READING; }
  if (prompt.includes('one small edit')) return '[]';
  if (prompt.includes('give 8 calls')) return '[{"of":"price","name":"fee","args":[1]},{"of":"price","name":"fee","args":[2]},{"of":"price","name":"nothing","args":[2]}]';
  return '```js\nexport function fee() {}\n```';
}

test('clash counts now and then by running', async () => {
  const world = outside({ now: carPark(CONTRACT), functions: { 'src/fee.js#fee': () => 600, 'build#fee': () => 500 }, answer: talker });
  const { text, exit } = await clash(world, { words: 'Make the first hour 5 zł.', talk: '', message: true });
  assert.equal(exit, 0);
  assert.match(text, /changes\n +price +now: +The first hour costs 6\.00 zł\. \(Director, 2026-10-05\)\n +then: The first hour costs 5\.00 zł\./);
  assert.match(text, /fee\(1\) +now 600 +then 500 +counted/);
  assert.match(text, /read 1 sentences and changed nothing/);
  assert.equal(world.tree['src/fee.js'], carPark()['src/fee.js']);
});

test('a trial changes the build that gave the examples', async () => {
  const functions = { 'src/fee.js#fee': () => 600, 'build#fee': () => 600 };
  const answer = (question: Question): string => (question.prompt.includes('touch nothing else') ? '[{"find":"fee() {}","replace":"fee() { return 5; }"}]' : talker(question));
  const world = outside({ now: carPark(CONTRACT), functions, answer });
  await examples(world, []);
  await clash(world, { words: 'a', talk: '', message: false });
  const edited = Object.values(world.tree).filter((text) => text.includes('return 5;'));
  assert.equal(edited.length, 2);
  assert.match(world.asked.at(-1)?.prompt ?? '', /was: The first hour costs 6\.00 zł\.\nis: +The first hour costs 5\.00 zł\./);
});

test('two trial builds that disagree count nothing', async () => {
  let next = 0;
  const { text } = await clash(outside({ now: carPark(CONTRACT), functions: { 'src/fee.js#fee': () => 600, 'build#fee': () => next++ }, answer: talker }), { words: 'a', talk: '', message: false });
  assert.match(text, /now 600 +then not counted/);
});

test('small talk from the hook prints nothing', async () => {
  assert.equal((await clash(outside({ now: carPark(), answer: talker }), { words: 'Thanks!', talk: '', message: true })).text, '');
});

test('a message that nobody could place is held against the graph, and no answer changes nothing', async () => {
  const world = outside({ now: carPark() });
  const { text, exit } = await clash(world, { words: 'x', talk: '', message: true });
  assert.equal(world.asked.length, 2);
  assert.equal(exit, 2);
  assert.match(text, /change nothing/);
});

test('examples are what two of three builds give', async () => {
  let build = 0;
  const functions = { 'build#fee': (hours: number) => (hours === 1 ? 600 : ++build === 3 ? 1 : 1200) };
  const world = outside({ now: carPark(CONTRACT), functions, answer: talker });
  const { text, exit } = await examples(world, []);
  assert.equal(exit, 0, text);
  assert.match(text, /two readings\n +price +fee\(2\) +1200 \| 1200 \| 1/);
  assert.equal(world.tree['.whycheck/examples/parking.jsonl']?.split('\n').length, 3);
  assert.match((await examples(world, ['parking'])).text, /parking +fresh/);
  const inputs = (): Question[] => world.asked.filter(({ prompt }) => prompt.includes('give 8 calls'));
  world.tree['.whycheck/graph/parking.yaml'] = `${GRAPH}lost:\n  text: A lost ticket costs 80 zł.\n  from: [price]\n  at: src/fee.js#fee\n`;
  await examples(world, []);
  assert.equal(inputs().length, 2);
  assert.match(inputs().at(-1)?.prompt ?? '', /For each of these sentences: \[lost\]\n/);
});

test('a call on which no two builds agree is no example', async () => {
  let build = 0;
  const world = outside({ now: carPark(CONTRACT), functions: { 'build#fee': (hours: number) => (hours === 1 ? 600 : ++build) }, answer: talker });
  const { text, exit } = await examples(world, []);
  assert.equal(exit, 1);
  assert.match(text, /no example\n +price +fee\(2\)/);
  const again = await examples(world, []);
  assert.equal(again.exit, 1);
  assert.match(again.text, /parking +fresh\nno example/);
});

test('agree keeps the words once and approves', async () => {
  const chosen = `${GRAPH}lost:\n  text: A lost ticket costs 80 zł.\n  from: [price]\n  chosen: The sum.\n`;
  const world = outside({ now: carPark({ '.whycheck/graph/parking.yaml': chosen }) });
  const given = { who: 'Ania', words: 'Yes, 80.', names: ['lost'] };
  assert.match((await agree(world, given)).text, /kept as +sources\/2026-12-26 Ania, lost\.md\napproved +lost/);
  await agree(world, given);
  assert.equal(world.files.list('.whycheck/sources').length, 2);
  assert.match((await explain(world, 'lost')).text, /^lost +approved, no place[\s\S]*yes: Ania, 2026-12-26/);
  await assert.rejects(agree(world, { ...given, names: ['price'] }), /nothing to approve/);
});

test('explain goes from a helper to the sentence it serves', async () => {
  const world = outside({ now: carPark({ 'src/fee.js': 'const six = () => 6;\nexport const fee = (h) => h * six();\n' }) });
  assert.match((await explain(world, 'src/fee.js#six')).text, /^price +approved, kept\n[\s\S]*Director, 2026-10-05/);
  await assert.rejects(explain(world, 'prise'), /it is no sentence/);
});

test('diff names the changed sentence behind a call, or nobody', async () => {
  const jsonl = { '.whycheck/examples/parking.jsonl': '{"of":"price","graph":"x","at":"src/fee.js#fee","args":[1],"gives":1}\n' };
  const functions = { 'src/fee.js#fee': () => 500, 'base/src/fee.js#fee': () => 600 };
  const before = carPark(jsonl);
  assert.match((await diff(outside({ now: before, before, functions }), { base: null, all: false })).text, /fee\(1\) +600 -> 500 +nobody asked/);
  const now = { ...before, '.whycheck/graph/parking.yaml': GRAPH.replace('6.00', '5.00') };
  assert.match((await diff(outside({ now, before, functions }), { base: null, all: false })).text, /600 -> 500 +price/);
});

test('prime fits on a page', async () => {
  const { text } = await prime(outside({ now: carPark() }));
  assert.match(text, /1 sentences, 0 areas with a contract, 0 questions, 0 choices without a yes/);
  assert.ok(text.split('\n').length < 40);
});
