import assert from 'node:assert/strict';
import { test } from 'node:test';
import { add } from '../../src/commands/add.ts';
import { check } from '../../src/commands/check.ts';
import { init } from '../../src/commands/init.ts';
import { open } from '../../src/commands/open.ts';
import { owner } from '../../src/commands/owner.ts';
import { say } from '../../src/commands/say.ts';
import { docs } from '../../src/commands/docs.ts';
import type { Question } from '../../src/ports/models.ts';
import type { World } from '../doubles/outside.ts';
import { GRAPH, carPark, outside } from '../doubles/outside.ts';

const graph = { base: null, full: false, graph: true };
const quiet = ({ prompt }: Question): string => (prompt.includes('"exclude"') ? '{"exclude":[],"think":[]}' : '[]');
const only = (part: string, said: string) => (question: Question): string => (question.prompt.includes(part) ? said : quiet(question));
const look = async (world: World): Promise<string> => (await check(outside(world), graph)).text;
const calm = (): number => 0.001;
const good = (name: string): number => (['onlyReworded', 'arithmetic', 'eachQuote', 'whoWhat', 'limitSide'].includes(name) ? 0.999 : 0.001);

test('a sentence the decision model finds right is not asked about again', async () => {
  const world = outside({ now: carPark(), answer: quiet, sieve: good });
  assert.match((await check(world, graph)).text, /PASS/);
  assert.equal(world.asked.filter(({ prompt }) => prompt.includes('WHAT IT FOLLOWS FROM')).length, 0);
});

test('a doubted sentence is a fault when the judge names a situation', async () => {
  const answer = (question: Question): string => (question.prompt.includes('Another reader') ? 'Yes.' : only('WHAT IT FOLLOWS FROM', '[{"n":0,"situation":"a guest pays 7"}]')(question));
  assert.match(await look({ now: carPark(), answer, sieve: (name) => 1 - good(name) }), /unfaithful +price\n +why: +it is not what it follows from: a guest pays 7/);
  assert.match(await look({ now: carPark(), answer }), /unfaithful +price/);
});

test('private words never go to the decision model', async () => {
  let asked = 0;
  const now = carPark({ '.whycheck/config.yaml': 'covers: ["src/**"]\nprivate: true\n' });
  await look({ now, answer: quiet, sieve: (name) => (asked++, good(name)) });
  assert.equal(asked, 0);
});

test('a changed sentence that lost an older rule goes to the judge', async () => {
  const now = carPark({ '.whycheck/graph/parking.yaml': GRAPH.replace('6.00 zł', '6.00 zł now') });
  const world = outside({ now, before: carPark(), answer: quiet, sieve: (name) => (name === 'lost1' ? 0.4 : good(name)) });
  await check(world, graph);
  assert.equal(world.asked.filter(({ prompt }) => prompt.includes('WHAT IT FOLLOWS FROM')).length, 1);
});

test('sentences that exclude each other are a fault, and a dependence without a link is told', async () => {
  const more = `${GRAPH}night:\n  text: The night is free.\n  from:\n    - { source: letter, quote: The first hour costs 6 zł. }\n`;
  const answer = only('"exclude"', '{"exclude":[{"n":0,"with":["night"],"situation":"an hour at night"}],"think":[{"n":0,"name":"night","why":"it named the price"}]}');
  const text = await look({ now: carPark({ '.whycheck/graph/parking.yaml': more.replace('6.00', '7.00') }), before: carPark({ '.whycheck/graph/parking.yaml': more }), answer });
  assert.match(text, /excludes +price\n +why: +it cannot be kept together with night: an hour at night/);
  assert.match(text, /think over +night: think it over because "price" changed/);
});

test('a value nobody decided is open', async () => {
  const now = carPark({ '.whycheck/contracts/parking.md': 'fee(hours) -> grosze' });
  assert.match(await look({ now, answer: only('Take every field', '[{"field":"amount","case":"the second hour"}]') }), /open +parking\n +why: +nothing says what amount is: the second hour/);
});

test('background that says how something works is a fault', async () => {
  const now = carPark({ '.whycheck/sources/letter.md': 'Who: D\nWhen: x\nWhere: y\n\nThe first hour costs 6 zł. We always close at ten sharp.\n', '.whycheck/cuts/letter.yaml': '- { quote: We always close at ten sharp., why: background }\n' });
  assert.match(await look({ now, answer: only('put aside as background', '[0]') }), /background +letter\n +why: +"We always close at ten sharp\." says how/);
  assert.match(await look({ now, answer: quiet, sieve: (name) => (name === 'told' ? calm() : good(name)) }), /PASS/);
});

test('a source comes in, its question goes to the owner, and the answer comes back', async () => {
  const world = outside({ now: carPark() });
  const { text } = await add(world, { who: 'Ania', matter: 'night', where: 'a call', words: 'The night should be free of charge. Thank you.' });
  assert.match(text, /kept as +sources\/2026-12-26 Ania, night\.md\nunread +The night should be free of charge\./);
  world.tree['.whycheck/graph/parking.yaml'] = `${GRAPH}night:\n  text: The night is free.\n  from:\n    - { source: "2026-12-26 Ania, night", quote: The night should be free of charge. }\n  asks: { text: "From when is it night?", until: From ten. }\n`;
  assert.match((await open(world, null)).text, /questions\n +night +From when is it night\? Until then: From ten\./);
  const waiting = JSON.parse((await owner(world)).text) as { sentence: string; answer: string[] }[];
  assert.deepEqual(waiting.map(({ sentence, answer }) => [sentence, answer[1]]), [['night', 'say']]);
  await say(world, { sentence: 'night', who: 'Ania', words: 'From eleven.' });
  assert.match(world.tree['.whycheck/graph/parking.yaml'] ?? '', /quote: From eleven\./);
  assert.doesNotMatch(world.tree['.whycheck/graph/parking.yaml'] ?? '', /asks/);
  await assert.rejects(say(world, { sentence: 'price', who: 'Ania', words: 'x' }), /no question waits there/);
});

test('init writes settings that can be read, once', async () => {
  const world = outside({ now: {} });
  await init(world, []);
  assert.match((await check(world, graph)).text, /PASS +0 sentences/);
  await assert.rejects(init(world, []), /already there/);
});

test('a sentence holds only in its period', async () => {
  const text = `${GRAPH}  during: { since: 2027-01-01, until: 2027-03-31 }\n`;
  const world = outside({ now: carPark({ '.whycheck/graph/parking.yaml': text }), answer: quiet });
  await check(world, graph);
  assert.ok(world.asked.some(({ system }) => system.includes('The first hour costs 6.00 zł. (holds from 2027-01-01 to 2027-03-31)')));
});

test('docs gives one part of the page', async () => {
  const page = '# All\n\nx\n\n## Files\n\na\n\n## whycheck clash "<words>"\n\nb\n';
  assert.equal((await docs(page, 'clash')).text, '## whycheck clash "<words>"\n\nb\n');
  assert.equal((await docs(page, 'nothing')).exit, 2);
});

test('a sentence agreed as a whole is read again when the one above it changes', async () => {
  const more = `${GRAPH}lost:\n  text: A lost ticket costs an hour more.\n  from: [price]\n  chosen: The whole sentence.\n`;
  const asked = async (now: string): Promise<number> => {
    const world = outside({ now: carPark({ '.whycheck/graph/parking.yaml': now }), before: carPark({ '.whycheck/graph/parking.yaml': more }), answer: quiet, sieve: good });
    await check(world, graph);
    return world.asked.filter(({ prompt }) => prompt.includes('A lost ticket') && prompt.includes('WHAT IT FOLLOWS FROM')).length;
  };
  assert.equal(await asked(more.replace('6.00', '5.00')), 1);
  assert.equal(await asked(`${more}\nnight:\n  text: x\n  from: [lost]\n`), 0);
});

test('a meaning that decides something is a fault', async () => {
  const now = carPark({ '.whycheck/terms.yaml': 'hour: { means: Any started hour except at night. }\n' });
  const said = await look({ now, before: carPark(), answer: only('must not decide anything', '[{"n":0,"why":"nights are left out"}]') });
  assert.match(said, /term +hour\n +why: +it decides something: nights are left out/);
  assert.match(await look({ now, before: carPark(), answer: quiet }), /PASS/);
});
