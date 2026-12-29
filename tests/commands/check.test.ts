import assert from 'node:assert/strict';
import { test } from 'node:test';
import { again } from '../../src/commands/again.ts';
import { agree } from '../../src/commands/agree.ts';
import { check } from '../../src/commands/check.ts';
import { ended } from '../../src/commands/ended.ts';
import { overrule } from '../../src/commands/overrule.ts';
import { areasOf } from '../../src/core/graph/areas.ts';
import { readGraph } from '../../src/core/graph/read-graph.ts';
import { answers, kindOf } from '../doubles/answers.ts';
import type { Functions, World } from '../doubles/outside.ts';
import { GRAPH, SOURCE, carPark, outside } from '../doubles/outside.ts';

const plain = { base: null, full: false, graph: false, commit: false };
type Outcome = { text: string; exit: number };
const look = async (world: World, options: Partial<typeof plain> = {}): Promise<Outcome> => check(outside({ answer: answers(), ...world }), { ...plain, ...options });

const CONTRACT = 'fee(hours) -> grosze';
const hashOf = (graph: string): string => areasOf(readGraph([{ area: 'parking', text: graph }]), new Map([['parking', CONTRACT]]))[0]?.hash ?? '';
const examples = (gives: (hours: number) => number, graph = GRAPH, hours = [1, 2]): string => hours.map((one) => `${JSON.stringify({ of: 'price', graph: hashOf(graph), at: 'src/fee.js#fee', args: [one], gives: gives(one) })}\n`).join('');
const FILES = { '.whycheck/contracts/parking.md': CONTRACT, '.whycheck/examples/parking.jsonl': examples((hours) => hours * 600) };
const old = carPark(FILES);
const code = (rate: number): string => `export function fee(hours) {\n  return hours * ${rate};\n}\n`;
const rate = (now: number, build = now, base = 600): Functions => ({ 'src/fee.js#fee': (hours: number) => hours * now, 'base/src/fee.js#fee': (hours: number) => hours * base, 'build#fee': (hours: number) => hours * build });
const DEARER = GRAPH.replace('6.00', '7.00');

test('a product as agreed passes, and nobody is asked twice', async () => {
  const world = outside({ now: carPark(), answer: answers() });
  assert.match((await check(world, plain)).text, /^whycheck: PASS +1 sentence, 0 calls run\n$/);
  const asked = world.asked.length;
  assert.equal((await check(world, plain)).exit, 0);
  assert.equal(world.asked.length, asked);
});

test('nothing to compare is no pass', async () => {
  await assert.rejects(look({ now: old, before: old }), /nothing differs from this commit, so nothing was checked/);
  assert.equal((await look({ now: old, before: old }, { commit: true })).exit, 0);
  assert.match((await look({ now: old, before: old, unstaged: ['src/fee.js'] }, { commit: true })).text, /would leave out 1 changed file, such as src\/fee\.js/);
});

test('questions that wait are no pass', async () => {
  const { text, exit } = await look({ now: carPark(), answer: () => null });
  assert.equal(exit, 2);
  assert.match(text, /NOT YET, questions wait/);
});

test('while the question that brings the calls waits, a new area has no finding about them', async () => {
  const now = carPark({ '.whycheck/contracts/parking.md': CONTRACT });
  const functions = rate(600);
  const waits = await look({ now, before: carPark(), functions, answer: (question) => (kindOf(question) === 'together' ? null : answers()(question)) });
  assert.equal(waits.exit, 2, waits.text);
  assert.match(waits.text, /^whycheck: NOT YET, questions wait/);
  assert.match((await look({ now, before: carPark(), functions })).text, /no example +parking/);
});

test('another result without a changed sentence is a fault, asks nobody, and is found next to the examples', async () => {
  const world = outside({ now: { ...old, 'src/fee.js': code(7) }, before: old, functions: rate(700), answer: answers() });
  const { text, exit } = await check(world, plain);
  assert.equal(exit, 1);
  assert.match(text, /broken +price\n +why: +fee\(1\) gives 700, and the graph says 600/);
  assert.ok(!world.asked.some((one) => kindOf(one) === 'build'));
  const odd: Functions = { ...rate(600), 'src/fee.js#fee': (hours: number) => (hours === 3 ? 1 : hours * 600) };
  assert.match((await look({ now: { ...old, 'src/fee.js': code(8) }, before: old, functions: odd })).text, /differs +parking\n +why: +fee\(3\) gave 1800 and now gives 1/);
});

test('examples are run whatever file was changed', async () => {
  assert.match((await look({ now: { ...old, 'prices.json': '7' }, before: old, functions: rate(700) })).text, /broken +price/);
});

test('a change that brings the code to what the sentences say is no fault', async () => {
  const wrong: Functions = { ...rate(600), 'base/src/fee.js#fee': (hours: number) => (hours === 3 ? 1 : hours * 600) };
  const { text, exit } = await look({ now: { ...old, 'src/fee.js': `${code(6)}// mended\n` }, before: old, functions: wrong });
  assert.equal(exit, 0, text);
});

test('a changed sentence is held against one version written from the sentences alone, which makes the examples', async () => {
  const now = { ...old, '.whycheck/graph/parking.yaml': DEARER, 'src/fee.js': code(7) };
  const answer = answers({ together: '{"exclude":[],"open":[],"calls":[{"n":0,"name":"fee","args":[24]}]}' });
  const apart = await look({ now, before: old, functions: rate(600, 700), answer });
  assert.equal(apart.exit, 1);
  assert.match(apart.text, /apart +parking\n +why: +fee\(24\) gives 14400, and a version written from the sentences alone gives 16800/);
  const world = outside({ now, before: old, functions: rate(700), answer });
  const { text, exit } = await check(world, plain);
  assert.equal(exit, 0, text);
  assert.equal(world.asked.filter((one) => kindOf(one) === 'build').length, 1);
  assert.match(world.tree['.whycheck/examples/parking.jsonl'] ?? '', /"args":\[24\],"gives":16800/);
  // With the examples and the verdicts at hand nobody is asked, as in CI.
  const ci = outside({ now: Object.fromEntries(Object.entries(world.tree).filter(([path]) => !/^base\/|\.local/.test(path))), before: old, functions: rate(700), answer: () => null });
  assert.equal((await check(ci, plain)).exit, 0);
  assert.equal(ci.asked.length, 0);
  // Another behaviour of the code than the one that was compared needs a new comparison.
  const later = outside({ now: ci.tree, before: old, functions: { ...rate(700), 'src/fee.js#fee': (hours: number) => (hours === 25 ? 1 : hours * 700) }, answer: () => null });
  assert.equal((await check(later, plain)).exit, 2);
});

test('a wrong version can be answered by another one, but not without an end', async () => {
  const now = { ...old, '.whycheck/graph/parking.yaml': DEARER, 'src/fee.js': code(7) };
  const world = outside({ now, before: old, functions: rate(700, 1), answer: answers() });
  assert.match((await check(world, plain)).text, /whycheck again parking/);
  assert.match((await again(world, 'parking')).text, /one more version/);
  assert.equal((await check(world, plain)).exit, 1);
  await again(world, 'parking');
  await assert.rejects(again(world, 'parking'), /3 versions already/);
});

test('a changed line that nobody asked for is a fault when it is confirmed, and an old one is not read', async () => {
  const now = { ...carPark(), 'src/fee.js': 'const memo = new Map();\nexport function fee(hours) {\n  return memo.get(hours) ?? hours * 6;\n}\n' };
  const found = JSON.stringify([{ n: 0, line: 'const memo = new Map();', what: 'keeps results in a cache' }]);
  assert.match((await look({ now, before: carPark(), answer: answers({ lines: found }) })).text, /unasked +src\/fee\.js:1\n +why: +keeps results in a cache; no sentence asks for it/);
  assert.equal((await look({ now, before: carPark(), answer: answers({ lines: found, confirm: '{"right":false}' }) })).exit, 0);
  const world = outside({ now, before: carPark(), answer: answers() });
  await check(world, plain);
  assert.match(world.asked.find((one) => kindOf(one) === 'lines')?.prompt ?? '', /\+const memo/);
  assert.ok(!(await look({ now: { ...carPark(), 'README.md': 'x' }, before: carPark(), answer: () => null })).text.includes('questions'));
});

test('a finding can be set aside by a person whose words say so, and by no others', async () => {
  const now = { ...carPark(), 'src/fee.js': `const memo = 1;\n${carPark()['src/fee.js']}` };
  const found = JSON.stringify([{ n: 0, line: 'const memo = 1;', what: 'a cache' }]);
  const of = (aside: string): ReturnType<typeof outside> => outside({ now: { ...now, 'src/fee.js': now['src/fee.js'].replace('const memo = 1;', 'export function fee2() { return fee(1); }') , '.whycheck/graph/parking.yaml': GRAPH.replace('#fee', '#fee\n    - src/fee.js#fee2').replace('at: ', 'at:\n    - ') }, before: carPark(), answer: answers({ lines: found, aside }) });
  const no = of('{"right":false}');
  assert.equal((await check(no, plain)).exit, 1);
  await assert.rejects(overrule(no, { where: 'src/fee.js', who: 'Ania', words: 'No, take that out.' }), /do not say that the finding is none/);
  const yes = of('{"right":true}');
  await check(yes, plain);
  await overrule(yes, { where: 'src/fee.js', who: 'Ania', words: 'That is no cache.' });
  const { text, exit } = await check(yes, plain);
  assert.equal(exit, 0, text);
});

test('a name without a sentence is a fault, a helper of a place is not, and an older one is debt', async () => {
  const rest = { 'src/fee.js': 'import { round } from "./round.js";\nexport function fee(hours) { return round(hours * 6); }\n', 'src/round.js': 'export const round = (x) => x;\nexport const spare = 1;\n' };
  const { text } = await look({ now: carPark(rest), before: carPark() });
  assert.match(text, /unasked +src\/round\.js#spare/);
  assert.match(text, /FAIL +1 fault;/);
  const debt = await look({ now: carPark({ ...rest, 'src/fee.js': `${rest['src/fee.js']}// a note\n` }), before: carPark(rest) });
  assert.equal(debt.exit, 0, debt.text);
  assert.match(debt.text, /debt 1 name\n/);
});

test('a place that goes is a fault, and one that was never there is to be built', async () => {
  assert.match((await look({ now: carPark({ 'src/fee.js': 'export function price() {}\n' }), before: carPark() })).text, /gone +price/);
  const built = await look({ now: carPark({ '.whycheck/graph/parking.yaml': `${GRAPH}lost:\n  text: A lost ticket costs 80 zł.\n  from: [price]\n  at: src/lost.js#lost\n` }), before: carPark() });
  assert.equal(built.exit, 0, built.text);
  assert.match(built.text, /to be built 1/);
});

test('a file that was renamed keeps its examples', async () => {
  const { 'src/fee.js': fee = '', ...rest } = old;
  const now = { ...rest, 'src/price.js': fee, '.whycheck/graph/parking.yaml': GRAPH.replace('src/fee.js', 'src/price.js') };
  const { text, exit } = await look({ now, before: old, functions: { 'src/price.js#fee': (hours: number) => hours * 600, 'build#fee': (hours: number) => hours * 600 } });
  assert.equal(exit, 0, text);
});

test('what guards the product does not vanish quietly', async () => {
  const story = { '.whycheck/stories/parking.jsonl': `${JSON.stringify({ of: 'price', story: 'One hour is 6 zł.', at: 'src/fee.js#fee', args: [1], gives: 600, yes: 'letter' })}\n` };
  const { '.whycheck/contracts/parking.md': _, ...bare } = old;
  assert.match((await look({ now: bare, before: old, functions: rate(600) })).text, /gone +parking\n +why: +its contract was taken away/);
  assert.match((await look({ now: { ...old, '.whycheck/examples/parking.jsonl': examples((hours) => hours * 600, GRAPH, [1]) }, before: old, functions: rate(600) })).text, /gone +parking\n +why: +1 of its examples was taken away/);
  assert.match((await look({ now: old, before: { ...old, ...story }, functions: rate(600) })).text, /gone +price\n +why: +a story that somebody accepted/);
});

test('words that a sentence answered for are named when the sentence goes', async () => {
  const more = { '.whycheck/sources/letter.md': `${SOURCE}The gate closes at ten every night.\n`, '.whycheck/graph/parking.yaml': `${GRAPH}gate:\n  text: The gate closes at 22:00.\n  from:\n    - { source: letter, quote: The gate closes at ten every night. }\n` };
  assert.match((await look({ now: carPark({ ...more, '.whycheck/graph/parking.yaml': GRAPH }), before: carPark(more) })).text, /lost +letter\n +why: +nothing was done with "The gate closes at ten every night\."/);
});

test('files leave covers only with a yes, and are judged by this change anyway', async () => {
  const now = { ...old, '.whycheck/config.yaml': 'covers: ["lib/**"]\n', 'src/fee.js': code(7) };
  const world = outside({ now, before: old, functions: rate(700), answer: answers() });
  assert.match((await check(world, plain)).text, /no yes +covers\n +why: +nobody approved that these files are no longer held against the graph: src\/fee\.js/);
  await agree(world, { who: 'Ania', words: 'Leave src out.', answers: 'Leave src out?', names: ['covers'] });
  assert.match((await check(world, plain)).text, /broken +price/);
  assert.match(world.asked.find((one) => kindOf(one) === 'words')?.prompt ?? '', /From now on only these files/);
});

test('a story goes with the sentence that was changed knowingly, and the others stay', async () => {
  const story = (of: string, hours: number, gives: number): string => `${JSON.stringify({ of, story: `${hours} hours.`, at: 'src/fee.js#fee', args: [hours], gives, yes: 'letter' })}\n`;
  const before = { ...old, '.whycheck/stories/parking.jsonl': story('price', 1, 600) + story('price', 0, 0) };
  const world = outside({ now: { ...before, '.whycheck/graph/parking.yaml': DEARER }, before, functions: rate(700), answer: answers() });
  assert.match((await check(world, plain)).text, /this story ends otherwise now and was taken out, so tell the person: 1 hours\./);
  assert.equal(world.tree['.whycheck/stories/parking.jsonl'], story('price', 0, 0));
  assert.match((await look({ now: { ...before, 'x.txt': '1' }, before, functions: rate(700) })).text, /story +price\n +why: +somebody accepted "1 hours\."/);
});

test('a story of a sentence that did not change is a fault when another change ends it otherwise', async () => {
  const more = `${GRAPH}night:\n  text: The night is free.\n  from: [price]\n  at: src/fee.js#fee\n`;
  const story = { '.whycheck/stories/parking.jsonl': `${JSON.stringify({ of: 'night', story: '1 hours.', at: 'src/fee.js#fee', args: [1], gives: 600, yes: 'letter' })}\n` };
  const before = { ...old, ...story, '.whycheck/graph/parking.yaml': more };
  assert.match((await look({ now: { ...before, '.whycheck/graph/parking.yaml': more.replace('6.00', '7.00') }, before, functions: rate(700) })).text, /story +night\n +why: +somebody accepted "1 hours\."/);
});

test('results that differ only far behind their beginning differ', async () => {
  const long = (end: string) => () => 'x'.repeat(400) + end;
  const { text } = await look({ now: { ...old, '.whycheck/graph/parking.yaml': DEARER }, before: old, functions: { 'src/fee.js#fee': long('a'), 'base/src/fee.js#fee': long('a'), 'build#fee': long('b') } });
  assert.match(text, /apart +parking/);
});

test('a function that moved is held against its old place, also next to the examples, and keeps its stories', async () => {
  const moved = (text: string): string => text.replaceAll('src/fee.js', 'src/new.js');
  const story = `${JSON.stringify({ of: 'price', story: '1 hours.', at: 'src/fee.js#fee', args: [1], gives: 600, yes: 'letter' })}\n`;
  const before: World['now'] = { ...old, '.whycheck/stories/parking.jsonl': story };
  const rest = Object.fromEntries(Object.entries(before).filter(([path]) => path !== 'src/fee.js'));
  const now = { ...rest, 'src/new.js': code(6), '.whycheck/graph/parking.yaml': moved(GRAPH) };
  const functions = (odd: number): Functions => ({ 'src/new.js#fee': (hours: number) => (hours === 3 ? odd : hours * 600), 'base/src/fee.js#fee': (hours: number) => hours * 600, 'build#fee': (hours: number) => hours * 600 });
  assert.doesNotMatch((await look({ now, before, functions: functions(1800) })).text, /story|differs/);
  assert.match((await look({ now, before, functions: functions(1) })).text, /differs +parking\n +why: +fee\(3\) gave 1800 and now gives 1/);
});

test('a function that is not built yet does not hide a broken one', async () => {
  const now = { ...old, 'src/fee.js': code(7), '.whycheck/graph/parking.yaml': `${GRAPH}night:\n  text: The night is free.\n  from: [price]\n  at: src/fee.js#night\n` };
  assert.match((await look({ now, before: old, functions: rate(700) })).text, /broken +price/);
});

test('with --full old differences are debt, and only the change stops', async () => {
  const past = carPark({ 'src/old.js': 'export const old = 1;\n' });
  assert.equal((await look({ now: past, before: past }, { full: true })).exit, 0);
  assert.match((await look({ now: { ...past, 'src/new.js': 'export const fresh = 1;\n' }, before: past }, { full: true })).text, /debt, not from this change: 1[\s\S]*src\/old\.js#old[\s\S]*unasked +src\/new\.js#fresh[\s\S]*FAIL +1 fault;/);
});

test('a commit takes everything that was judged', async () => {
  assert.equal((await look({ now: carPark(), unstaged: ['.whycheck/verdicts'] }, { commit: true })).exit, 1);
  assert.equal((await look({ now: carPark() }, { commit: true })).exit, 0);
});

test('the end of a turn sends the agent back for a promise and for code nobody asked for', async () => {
  const at = async (world: Partial<World>, cut: number | undefined): Promise<Outcome> => ended(outside({ now: old, before: old, functions: rate(600), ...(cut === undefined ? {} : { sieve: () => cut }), ...world }), 'The numbers follow.');
  assert.match((await at({}, 0.9)).text, /Write the answer now/);
  assert.deepEqual([(await at({}, 0.1)).exit, (await at({}, 0.5)).exit, (await at({}, undefined)).exit], [0, 0, 0]);
  assert.equal((await at({ now: { ...old, '.whycheck/config.yaml': 'covers: ["src/**"]\nprivate: true\n' } }, 0.9)).exit, 0);
  assert.match((await at({ now: { ...old, 'src/fee.js': code(7) }, functions: rate(700) }, 0.1)).text, /nobody agreed[\s\S]*broken +price/);
});
