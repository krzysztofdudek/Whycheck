import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check } from '../../src/commands/check.ts';
import { areasOf } from '../../src/core/graph/areas.ts';
import { readGraph } from '../../src/core/graph/read-graph.ts';
import type { World } from '../doubles/outside.ts';
import { GRAPH, SOURCE, carPark, outside } from '../doubles/outside.ts';

const nothing = (): string => '[]';
const look = async (world: World, full = false): Promise<{ text: string; exit: number }> => check(outside(world), { base: null, full });

const CONTRACT = 'fee(hours) -> grosze';
const hash = areasOf(readGraph([{ area: 'parking', text: GRAPH }]), new Map([['parking', CONTRACT]]))[0]?.hash ?? '';
const example = (gives: number, graph = hash): string => `${JSON.stringify({ of: 'price', graph, at: 'src/fee.js#fee', args: [1], gives })}\n`;
const called = (gives: number, graph?: string): Record<string, string> => ({ '.whycheck/contracts/parking.md': CONTRACT, '.whycheck/examples/parking.jsonl': example(gives, graph) });

test('a product as agreed passes, and is not read twice', async () => {
  const world = outside({ now: carPark(), answer: nothing });
  const first = await check(world, { base: null, full: false });
  assert.equal(first.exit, 0, first.text);
  assert.match(first.text, /^whycheck: PASS +1 sentences, 0 examples, 1 files read\n$/);
  await check(world, { base: null, full: false });
  assert.equal(world.asked.length, 1);
});

test('a change that touches nothing of the product asks no model', async () => {
  const world = outside({ now: carPark({ 'README.md': 'new' }), before: carPark() });
  const { text, exit } = await check(world, { base: null, full: false });
  assert.equal(exit, 0, text);
  assert.equal(world.asked.length, 0);
});

test('a name without a sentence is a fault, and a helper of a place is not', async () => {
  const code = 'import { round } from "./round.js";\nfunction hourly() { return 6; }\nexport function fee(hours) { return round(hours * hourly()); }\n';
  const rest = { 'src/fee.js': code, 'src/round.js': 'export const round = (x) => x;\nexport const spare = 1;\n' };
  const { text, exit } = await look({ now: carPark(rest), before: carPark(), answer: nothing });
  assert.equal(exit, 1);
  assert.match(text, /unasked +src\/round\.js#spare/);
  assert.match(text, /FAIL +1 faults/);
});

test('code older than its graph is debt and stops nothing', async () => {
  const old = carPark({ 'src/old.js': 'export const old = 1;\n' });
  const { text, exit } = await look({ now: { ...old, 'src/fee.js': `${old['src/fee.js']}// a note\n` }, before: old, answer: nothing });
  assert.equal(exit, 0, text);
  assert.match(text, /debt 1 names/);
});

test('a place that goes is a fault, and one that was never there is to be built', async () => {
  const more = `${GRAPH}lost:\n  text: A lost ticket costs 80 zł.\n  from: [price]\n  at: src/lost.js#lost\n`;
  const gone = await look({ now: carPark({ 'src/fee.js': 'export function price() {}\n' }), before: carPark(), answer: nothing });
  assert.match(gone.text, /gone +price/);
  const built = await look({ now: carPark({ '.whycheck/graph/parking.yaml': more }), before: carPark(), answer: nothing });
  assert.equal(built.exit, 0, built.text);
  assert.match(built.text, /to be built 1/);
});

test('an edited source is a fault', async () => {
  const { text } = await look({ now: carPark({ '.whycheck/sources/letter.md': `${SOURCE}And more.\n` }), before: carPark() });
  assert.match(text, /edited +letter/);
});

test('a broken example names the call, what came and what should come', async () => {
  const { text, exit } = await look({ now: carPark(called(600)), functions: { 'src/fee.js#fee': () => 6 }, answer: nothing });
  assert.equal(exit, 1);
  assert.match(text, /broken +price\n +why: +fee\(1\) gives 6, and the graph says 600\n +next: mend src\/fee\.js#fee/);
});

test('examples of another graph are not run', async () => {
  const { text } = await look({ now: carPark(called(600, 'other')), functions: { 'src/fee.js#fee': () => 6 }, answer: nothing });
  assert.match(text, /not fresh +parking/);
  assert.doesNotMatch(text, /broken/);
});

test('another result without a changed sentence is a fault, also when the example was changed with it', async () => {
  const functions = { 'src/fee.js#fee': () => 700, 'base/src/fee.js#fee': () => 600 };
  const { text } = await look({ now: carPark({ ...called(700), 'src/fee.js': 'export function fee() { return 700; }\n' }), before: carPark(called(600)), functions, answer: nothing });
  assert.match(text, /differs +price\n +why: +fee\(1\) gave 600 and now gives 700/);
});

test('something inside a place is a fault when a stronger model confirms it', async () => {
  const answer = (said: string) => ({ prompt }: { prompt: string }): string => (prompt.includes('Another reader answered') ? said : '[{"what":"keeps results in a cache","line":"return hours * 6;"}]');
  const yes = await look({ now: carPark(), answer: answer('Yes.') });
  assert.match(yes.text, /unasked +src\/fee\.js:2\n +why: +keeps results in a cache; no sentence asks for it/);
  assert.equal((await look({ now: carPark(), answer: answer('No') })).exit, 0);
});

test('without an answer of the model nothing passes', async () => {
  const { text, exit } = await look({ now: carPark() });
  assert.equal(exit, 2);
  assert.match(text, /not read +src\/fee\.js/);
});
