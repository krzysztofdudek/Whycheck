import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check } from '../../src/commands/check.ts';
import { examples } from '../../src/commands/examples.ts';
import { holes } from '../../src/commands/holes.ts';
import { accept, stories } from '../../src/commands/stories.ts';
import { areasOf } from '../../src/core/graph/areas.ts';
import { readGraph } from '../../src/core/graph/read-graph.ts';
import type { Question } from '../../src/ports/models.ts';
import type { Functions, Tree } from '../doubles/outside.ts';
import { GRAPH, carPark, outside } from '../doubles/outside.ts';

const CONTRACT = 'fee(hours) -> grosze';
const hash = areasOf(readGraph([{ area: 'parking', text: GRAPH }]), new Map([['parking', CONTRACT]]))[0]?.hash ?? '';
const EXAMPLE = `${JSON.stringify({ of: 'price', said: 'x', graph: hash, at: 'src/fee.js#fee', args: [1], gives: 600 })}\n`;
const PROVEN = { [`.whycheck/.local/builds/proven-${hash}.mjs`]: 'export const fee = (h) => h * 600;\n' };
const ready = (change: Tree = {}): Tree => carPark({ '.whycheck/contracts/parking.md': CONTRACT, '.whycheck/examples/parking.jsonl': EXAMPLE, ...PROVEN, ...change });
const all = { base: null, full: false, graph: false };
const quiet = ({ prompt }: Question): string => (prompt.includes('"exclude"') ? '{"exclude":[],"think":[]}' : '[]');
const only = (part: string, said: string) => (question: Question): string => (question.prompt.includes(part) ? said : quiet(question));

test('the product and a proven build meet the same odd situations', async () => {
  const now = ready({ [`.whycheck/.local/worlds/${hash}.mjs`]: 'x' });
  const functions: Functions = { 'src/fee.js#fee': (hours: number) => (hours === 7 ? 1 : hours * 600), 'build#fee': (hours: number) => hours * 600, 'build#worlds': () => [{ name: 'fee', args: [2] }, { name: 'fee', args: [7] }, { name: 'gone', args: [] }] };
  const { text } = await check(outside({ now, functions, answer: quiet }), all);
  assert.match(text, /world +parking\n +why: +fee\(7\) gives 1, and a build from the graph alone gives 4200/);
  assert.match(text, /2 odd situations/);
});

test('a hole is a real difference that the sentences do not decide and an ordinary person meets', async () => {
  const edit = JSON.stringify([{ what: 'Ania pays more', find: 'h * 600', replace: 'h * 601', name: 'fee', args: [1] }, { what: 'nothing', find: 'gone', replace: '', name: 'fee', args: [1] }]);
  let run = 0;
  const functions = { 'build#fee': () => 600 + (run++ % 2) };
  const answer = (said: string) => ({ prompt }: Question): string => (prompt.includes('malicious genie') ? edit : said);
  const open = await holes(outside({ now: ready(), functions, answer: answer('[{"n":0,"decided":false,"ordinary":true},{"n":1,"decided":true,"ordinary":true}]') }), []);
  assert.equal(open.exit, 1);
  assert.match(open.text, /hole +parking\n +Ania pays more\n +fee\(1\)\n +gives 600\n +or +601/);
  assert.match(open.text, /1 holes in 1 areas/);
  assert.equal((await holes(outside({ now: carPark({ '.whycheck/contracts/parking.md': CONTRACT }) }), [])).exit, 2);
});

test('a story nobody objected to stays and guards', async () => {
  const functions: Functions = { 'build#fee': (hours: number) => hours * 600, 'src/fee.js#fee': (hours: number) => hours * 600 };
  const answer = ({ prompt }: Question): string => (prompt.includes('Give 14 calls') ? '[{"of":"price","name":"fee","args":[1]},{"of":"price","name":"fee","args":[2]}]' : prompt.includes('Tell each') ? '["Ania stays an hour and pays 6 zł.","Two hours cost 12 zł."]' : quiet({ prompt } as Question));
  const world = outside({ now: ready(), functions, answer });
  assert.match((await stories(world, 'parking')).text, /1\. Ania stays an hour and pays 6 zł\.\n2\. Two hours/);
  const set = /accept (parking-\w+)/.exec((await stories(world, 'parking')).text)?.[1] ?? '';
  await assert.rejects(accept(world, { set: 'parking-0', who: 'Ania', words: 'Yes.', except: [] }), /another set of stories waits/);
  assert.match((await accept(world, { set, who: 'Ania', words: 'The second is wrong.', except: [2] })).text, /accepted +1 of 2/);
  assert.equal(world.tree['.whycheck/stories/parking.jsonl']?.split('\n').length, 2);
  functions['src/fee.js#fee'] = () => 5;
  assert.match((await check(world, all)).text, /story +price\n +why: +somebody accepted "Ania stays an hour and pays 6 zł\.", and now fee\(1\) gives 5/);
  functions['build#fee'] = () => 5;
  const again = (await stories(world, 'parking')).text;
  await accept(world, { set: /accept (parking-\w+)/.exec(again)?.[1] ?? '', who: 'Ania', words: 'So be it.', except: [] });
  assert.equal(world.tree['.whycheck/stories/parking.jsonl']?.split('\n').filter((line) => line.includes('"args":[1]')).length, 1);
  assert.doesNotMatch((await check(world, all)).text, /story +price/);
});

test('a call that a reader names is told when it really changed and no build agrees with it', async () => {
  const before = ready();
  const now = { ...before, 'src/fee.js': 'export function fee(hours) {\n  return hours === 3 ? 1 : hours * 6;\n}\n' };
  const answer = only('Somebody changed the code', '[{"name":"fee","args":[3]},{"name":"fee","args":[4]}]');
  const functions: Functions = { 'base/src/fee.js#fee': (hours: number) => hours * 600, 'src/fee.js#fee': (hours: number) => (hours === 3 ? 1 : hours * 600), 'build#fee': (hours: number) => hours * 600 };
  assert.match((await check(outside({ now, before, functions, answer }), all)).text, /differs +parking\n +why: +fee\(3\) gave 1800 and now gives 1/);
  functions['build#fee'] = (hours: number) => (hours === 3 ? 1 : hours * 600);
  assert.equal((await check(outside({ now, before, functions, answer }), all)).exit, 0);
});

test('what no run shows is a fault when a second reading confirms it', async () => {
  const answer = (said: string) => (question: Question): string => (question.prompt.includes('Another reader says') ? said : only('what a single run does not show', '[{"n":0,"situation":"Two people pay at once.","line":"return hours * 6;"}]')(question));
  assert.match((await check(outside({ now: carPark(), answer: answer('Yes, it can.') }), all)).text, /broken +src\/fee\.js:2\n +why: +Two people pay at once\. The graph says: The first hour costs/);
  assert.equal((await check(outside({ now: carPark(), answer: answer('No.') }), all)).exit, 0);
});

test('a screen that is not as drawn is a fault with its place', async () => {
  const now = carPark({ '.whycheck/config.yaml': 'covers: ["src/**"]\nscreens: { month: { page: page.html, width: 10, height: 10 } }\n', '.whycheck/drawings/month.html': 'x' });
  const picture = (value: number): { width: number; height: number; points: Uint8Array } => ({ width: 10, height: 10, points: new Uint8Array(400).fill(255).fill(value, 40, 80) });
  const look = async (value: number): Promise<{ text: string; exit: number }> => check(outside({ now, answer: quiet, pictures: { '.whycheck/drawings/month.html': picture(255), 'page.html': picture(value) } }), all);
  assert.match((await look(0)).text, /screen +month\n +why: +10\.0% of page\.html is not as drawn, between 0,1 and 9,1/);
  assert.equal((await look(250)).exit, 0);
  assert.equal((await check(outside({ now, answer: quiet }), all)).exit, 2);
});

test('the answers of an assistant are judged by the sentences', async () => {
  const now = carPark({ '.whycheck/questions/parking.yaml': 'at: src/fee.js#fee\nquestions: [How much?]\n' });
  const functions = { 'src/fee.js#fee': () => 'It is free.' };
  assert.match((await check(outside({ now, functions, answer: only('The assistant answered', '{"breaks":true,"why":"an hour costs 6"}') }), all)).text, /answer +parking\n +why: +asked "How much\?": an hour costs 6/);
  assert.equal((await check(outside({ now, functions, answer: only('The assistant answered', '{"breaks":false,"why":""}') }), all)).exit, 0);
});

test('a story goes with the sentence that was changed knowingly, and the others stay', async () => {
  const story = (of: string, hours: number, gives: number): string => `${JSON.stringify({ of, story: `${hours} hours.`, at: 'src/fee.js#fee', args: [hours], gives, yes: 'letter' })}\n`;
  const graph = `${GRAPH}long:\n  text: Ten hours cost 50 zł.\n  from:\n    - { source: letter, quote: The first hour costs 6 zł. }\n  at: src/fee.js#fee\n`;
  const before = ready({ '.whycheck/graph/parking.yaml': graph, '.whycheck/stories/parking.jsonl': story('price', 1, 600) + story('long', 10, 5000) });
  const now = { ...before, '.whycheck/graph/parking.yaml': graph.replace('6.00', '7.00') };
  const functions: Functions = { 'build#fee': (hours: number) => (hours === 10 ? 4000 : hours * 700) };
  const answer = ({ prompt }: Question): string => (prompt.includes('give 8 calls') ? '[{"of":"price","name":"fee","args":[1]},{"of":"long","name":"fee","args":[10]}]' : prompt.includes('Write one JavaScript ES module') ? '```js\nexport const fee = 1;\n```' : '[]');
  const world = outside({ now, before, functions, answer });
  assert.match((await examples(world, [])).text, /stories taken out, because their sentence changed\n +price +1 hours\./);
  assert.equal(world.tree['.whycheck/stories/parking.jsonl'], story('long', 10, 5000));
});
