import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agree } from '../../src/commands/agree.ts';
import { diff } from '../../src/commands/diff.ts';
import { ended } from '../../src/commands/ended.ts';
import { examples } from '../../src/commands/examples.ts';
import { explain } from '../../src/commands/explain.ts';
import { onMessage, prime } from '../../src/commands/prime.ts';
import type { Question } from '../../src/ports/models.ts';
import { GRAPH, carPark, outside } from '../doubles/outside.ts';

const CONTRACT = { '.whycheck/contracts/parking.md': 'fee(hours) -> grosze' };

function talker({ prompt }: Question): string {
  if (prompt.includes('one small edit')) return '[]';
  if (prompt.includes('give 8 calls')) return '[{"of":"price","name":"fee","args":[1]},{"of":"price","name":"fee","args":[2]},{"of":"price","name":"nothing","args":[2]}]';
  return '```js\nexport function fee() {}\n```';
}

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

test('the text under a message asks to look before answering, and is not there without a sentence', async () => {
  assert.match((await onMessage(outside({ now: carPark() }))).text, /^Whycheck\. Do this before you answer/);
  assert.equal((await onMessage(outside({ now: { '.whycheck/config.yaml': 'covers: []' } }))).text, '');
});

test('an answer that is only promised is sent back, and nobody looks without a decision model or with private words', async () => {
  const look = async (cut: number | undefined, config = 'covers: []\n'): Promise<number> => (await ended(outside({ now: carPark({ '.whycheck/config.yaml': config }), ...(cut === undefined ? {} : { sieve: () => cut }) }), 'The numbers follow.')).exit;
  assert.deepEqual([await look(0.9), await look(0.1), await look(undefined), await look(0.9, 'covers: []\nprivate: true\n')], [1, 0, 0, 0]);
});

test('words of the list reach the agent, the builds and the freshness of examples', async () => {
  const words = { '.whycheck/terms.yaml': 'first hour: { means: The hour that begins with the entry., not: [start] }\nnight: { means: The dark hours. }\n' };
  assert.match((await prime(outside({ now: carPark(words) }))).text, /- first hour: The hour that begins with the entry\. Not: start\./);
  const world = outside({ now: carPark({ ...CONTRACT, ...words }), functions: { 'build#fee': () => 600 }, answer: talker });
  await examples(world, []);
  const build = world.asked.find(({ prompt }) => prompt.includes('Write one JavaScript ES module'))?.prompt ?? '';
  assert.match(build, /WHAT WORDS MEAN here:\nfirst hour: The hour/);
  assert.doesNotMatch(build, /dark hours/);
  assert.match((await examples(world, [])).text, /fresh/);
  world.tree['.whycheck/terms.yaml'] = 'first hour: { means: The hour after the barrier opens. }\n';
  assert.doesNotMatch((await examples(world, [])).text, /fresh/);
});
