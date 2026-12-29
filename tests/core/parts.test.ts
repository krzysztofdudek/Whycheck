import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coversHash, leftOut } from '../../src/core/checks/covered.ts';
import { lostFragments } from '../../src/core/checks/fates.ts';
import { variations } from '../../src/core/examples/vary.ts';
import { keptAlready } from '../../src/core/graph/kept.ts';
import { readGraph } from '../../src/core/graph/read-graph.ts';
import { readSource } from '../../src/core/graph/read-source.ts';
import { usesBetween } from '../../src/core/places/reached.ts';
import { readSettings } from '../../src/core/settings/settings.ts';
import { placesOfQuote } from '../../src/core/text/words.ts';

const source = (name: string, words: string): ReturnType<typeof readSource> => readSource(name, `Who: Ania\nWhen: 2026-12-26\nWhere: a talk\n\n${words}\n`);
const graph = (text: string): ReturnType<typeof readGraph> => readGraph([{ area: 'a', text }]);

test('words are kept already only when they were the last said about their matter today', () => {
  const said = (words: string, answers?: string): Parameters<typeof keptAlready>[1] => ({ who: 'Ania', matter: 'a', where: 'a talk', words, ...(answers === undefined ? {} : { answers }) });
  const of = (name: string, words: string): [string, ReturnType<typeof readSource>] => [name, source(name, words)];
  const sources = new Map([of('2026-12-26 Ania, a', 'No.'), of('2026-12-26 Ania, a 10', 'No.'), of('2026-12-26 Ania, a 2', 'Yes.')]);
  assert.equal(keptAlready(sources, said('No.'), '2026-12-26'), '2026-12-26 Ania, a 10');
  assert.deepEqual([said('Yes.'), said('No.', 'Why?')].map((one) => keptAlready(sources, one, '2026-12-26')), [null, null]);
  assert.equal(keptAlready(sources, said('No.'), '2026-12-27'), null);
});

test('an old yes to the same list of files is none', () => {
  const settings = (covers: string, agreed = ''): ReturnType<typeof readSettings> => readSettings(`covers: ${covers}\n${agreed}`);
  const yes = `agreed: { source: s, quote: Yes., of: ${JSON.stringify(coversHash(['lib/**']))} }\n`;
  assert.equal(leftOut(['src/a.js'], settings('["**"]'), settings('["lib/**"]', yes)).length, 0);
  assert.equal(leftOut(['src/a.js'], settings('["**"]', yes), settings('["lib/**"]', yes)).length, 1);
  assert.throws(() => settings('["**"]', yes.replace(' }', ', note: ok }')), /note/);
});

test('a short sentence that was answered for cannot go quietly', () => {
  const sources = new Map([['s', source('s', 'The gate opens at six. No ads. It closes at ten.')]]);
  const with_ = (more: string): Parameters<typeof lostFragments>[0] => ({ graph: graph(`gate:\n  text: g\n  from:\n    - { source: s, quote: The gate opens at six. }\n    - { source: s, quote: It closes at ten. }\n${more}`), sources, cuts: [] });
  const ads = 'ads:\n  text: a\n  from: [{ source: s, quote: No ads. }]\n';
  assert.deepEqual(lostFragments(with_(ads), with_('')).map(({ kind }) => kind), ['lost']);
  assert.deepEqual(lostFragments(with_(ads), with_(ads)), []);
});

test('a call is tried with five values of the others, whatever its own is', () => {
  const calls = [1, 10, 20, 30, 40, 50].map((one) => ({ at: { file: 'a.js', name: 'f' }, args: [{ one, two: `${one}` }] }));
  const tried = new Set(variations(calls).filter(({ args }) => (args[0] as { two: string }).two === '1').map(({ args }) => (args[0] as { one: number }).one));
  for (const other of [10, 20, 30, 40, 50]) assert.ok(tried.has(other), String(other));
});

test('a quote does not end inside a word with an apostrophe', () => {
  assert.deepEqual(placesOfQuote('You can', "You can't delete the log"), []);
  assert.deepEqual(placesOfQuote('eau', "l'eau froide"), [2]);
  assert.deepEqual(placesOfQuote('yes', "He said 'yes' to it"), [9]);
});

test('an import of a folder leads to its index, also with a slash behind it', () => {
  const file = (path: string, name: string, uses: string[], imports: { from: string; name: string; as: string }[]): Parameters<typeof usesBetween>[0][number] => ({ path, names: [{ name, uses, line: 1 }], imports, handsOn: [] }) as never;
  const uses = usesBetween([file('src/index.ts', 'x', [], []), file('src/a/b.ts', 'y', ['x'], [{ from: '../', name: 'x', as: 'x' }])]);
  assert.deepEqual(uses.get('src/a/b.ts#y'), ['src/index.ts#x']);
});
