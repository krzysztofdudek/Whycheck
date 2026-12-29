import assert from 'node:assert/strict';
import { test } from 'node:test';
import { add } from '../../src/commands/add.ts';
import { agree } from '../../src/commands/agree.ts';
import { check } from '../../src/commands/check.ts';
import { diff } from '../../src/commands/diff.ts';
import { doctor } from '../../src/commands/doctor.ts';
import { explain } from '../../src/commands/explain.ts';
import { hook } from '../../src/commands/hook.ts';
import { init } from '../../src/commands/init.ts';
import { open } from '../../src/commands/open.ts';
import { owner } from '../../src/commands/owner.ts';
import { onMessage, prime } from '../../src/commands/prime.ts';
import { say } from '../../src/commands/say.ts';
import { accept, stories } from '../../src/commands/stories.ts';
import { withQuestions } from '../../src/commands/with-questions.ts';
import type { Stopped } from '../../src/core/report/fault.ts';
import type { Question } from '../../src/ports/models.ts';
import { answers, kindOf } from '../doubles/answers.ts';
import type { World } from '../doubles/outside.ts';
import { GRAPH, SOURCE, carPark, outside } from '../doubles/outside.ts';

const graph = { base: null, full: false, graph: true, commit: false };
const look = async (world: World): Promise<string> => (await check(outside({ answer: answers(), ...world }), graph)).text;
const promptOf = (asked: readonly Question[], kind: string): string => asked.find((one) => kindOf(one) === kind)?.prompt ?? '';

test('a sentence that says something else than the words is a fault when it is confirmed', async () => {
  const words = '[{"n":0,"why":"a guest pays 7"}]';
  assert.match(await look({ now: carPark(), answer: answers({ words }) }), /not said so +price\n +why: +a guest pays 7/);
  assert.match(await look({ now: carPark(), answer: answers({ words, confirm: '{"right":false}' }) }), /PASS/);
});

test('a reader sees the whole sentence around a quote, what was chosen, and the answer to it', async () => {
  const now = carPark({
    '.whycheck/sources/letter.md': SOURCE.replace('The first hour costs 6 zł.', 'Not so: the first hour costs 6 zł. Bye.'),
    '.whycheck/graph/parking.yaml': GRAPH.replace('quote: The first hour costs 6 zł.', 'quote: the first hour costs 6 zł.') + '  chosen: In coins.\n',
  });
  const world = outside({ now, answer: answers() });
  await agree(world, { who: 'Ania', words: 'No, never.', answers: 'In coins?', names: ['price'] });
  const { text } = await check(world, graph);
  assert.match(text, /PASS/);
  const prompt = promptOf(world.asked, 'words');
  assert.match(prompt, /taken from: "Not so: the first hour costs 6 zł\."/);
  assert.match(prompt, /DECIDED ITSELF: In coins\.\nWHAT THE PERSON ANSWERED TO THAT:[\s\S]*No, never\./);
});

test('whatever is put aside is read, for every reason', async () => {
  const cut = (why: string): World['now'] => carPark({ '.whycheck/sources/letter.md': `${SOURCE}We always close at ten sharp.\n`, '.whycheck/cuts/letter.yaml': `- { quote: We always close at ten sharp., why: ${why} }\n` });
  for (const why of ['background', 'wish', 'answer']) {
    const world = outside({ now: cut(why), answer: answers() });
    await check(world, graph);
    assert.match(promptOf(world.asked, 'words'), new RegExp(`PUT ASIDE as ${why}`));
  }
});

test('sentences that exclude each other and what they leave open are faults', async () => {
  const now = carPark({ '.whycheck/contracts/parking.md': 'fee(hours) -> grosze' });
  const together = '{"exclude":[{"n":0,"with":["night"],"situation":"an hour at night"}],"open":[{"n":0,"field":"amount","case":"the second hour"}],"calls":[]}';
  const text = await look({ now, answer: answers({ together }) });
  assert.match(text, /excludes +price\n +why: +it cannot be kept together with night: an hour at night/);
  assert.match(text, /open +price\n +why: +nothing says what amount is: the second hour/);
});

test('a choice needs a yes, and it holds for the text it was given to', async () => {
  const chosen = `${GRAPH}lost:\n  text: A lost ticket costs 80 zł.\n  from: [price]\n  chosen: The sum.\n`;
  const world = outside({ now: carPark({ '.whycheck/graph/parking.yaml': chosen }), answer: answers() });
  assert.match((await check(world, graph)).text, /no yes +lost/);
  assert.match((await agree(world, { who: 'Ania', words: 'Yes, 80.', answers: '80?', names: ['lost'] })).text, /kept as +sources\/2026-12-26 Ania, lost\.md\napproved +lost/);
  assert.match((await explain(world, 'lost')).text, /^lost +approved, no place[\s\S]*yes: Ania, 2026-12-26/);
  await assert.rejects(agree(world, { who: 'Ania', words: 'Yes.', answers: 'In coins?', names: ['price'] }), /nothing to approve/);
  await assert.rejects(look({ now: carPark({ '.whycheck/graph/parking.yaml': `${GRAPH}  chosen: [In coins.]\n` }) }), /is no text/);
});

test('an edited source is a fault, and quotes may be typed with other quotation marks', async () => {
  assert.match(await look({ now: carPark({ '.whycheck/sources/letter.md': `${SOURCE}And more.\n` }), before: carPark() }), /edited +letter/);
  const now = carPark({ '.whycheck/sources/letter.md': SOURCE.replace('The first hour costs 6 zł.', 'The guest’s first hour costs 6 zł.'), '.whycheck/graph/parking.yaml': GRAPH.replace('quote: The first hour costs 6 zł.', 'quote: "The guest\'s first hour costs 6 zł."') });
  assert.match(await look({ now }), /PASS/);
});

test('a source comes in, its question goes to the owner, and the answer comes back', async () => {
  const world = outside({ now: carPark() });
  const { text } = await add(world, { who: 'Ania', matter: 'night', where: 'a call', words: 'The night should be free of charge. Thank you.' });
  assert.match(text, /kept as +sources\/2026-12-26 Ania, night\.md\nunread +The night should be free of charge\./);
  world.tree['.whycheck/graph/parking.yaml'] = `${GRAPH}night:\n  text: The night is free.\n  from:\n    - { source: "2026-12-26 Ania, night", quote: The night should be free of charge. }\n  asks:\n    text: From when is it night?\n    context: The gate closes at eleven.\n    options:\n      - { choice: From ten, means: An hour more is free. }\n      - { choice: From eleven, means: As the gate closes. }\n    recommend: { choice: From eleven, because: Nobody drives in later. }\n    stands: The new price list.\n    until: From ten.\n`;
  assert.match((await open(world, null)).text, /questions\n +night +From when is it night\? Until then: From ten\./);
  const waiting = JSON.parse((await owner(world)).text) as { sentence: string; answer: string[]; options: unknown[]; recommend: unknown; stands: string; context: string }[];
  assert.deepEqual(waiting.map(({ sentence, answer }) => [sentence, answer[1]]), [['night', 'say']]);
  assert.deepEqual([waiting[0]?.options.length, waiting[0]?.recommend, waiting[0]?.stands, waiting[0]?.context], [2, { choice: 'From eleven', because: 'Nobody drives in later.' }, 'The new price list.', 'The gate closes at eleven.']);
  await say(world, { sentence: 'night', who: 'Ania', words: 'From eleven.' });
  assert.match(world.tree['.whycheck/graph/parking.yaml'] ?? '', /quote: From eleven\./);
  await assert.rejects(say(world, { sentence: 'price', who: 'Ania', words: 'x' }), /no question waits there/);
});

test('a helper reads a yes beside what the person was shown', async () => {
  const chosen = `${GRAPH}lost:\n  text: A lost ticket costs 80 zł.\n  from: [price]\n  chosen: The sum.\n`;
  const world = outside({ now: carPark({ '.whycheck/graph/parking.yaml': chosen }), answer: answers() });
  await agree(world, { who: 'Ania', words: 'Yes.', answers: 'Is a lost ticket 80 zł?', names: ['lost'] });
  await check(world, graph);
  assert.match(promptOf(world.asked, 'words'), /ANSWERED TO THAT:[\s\S]*"Yes\."[\s\S]*SHOWN OR ASKED:[\s\S]*Is a lost ticket 80 zł\?/);
  const bare = outside({ now: carPark({ '.whycheck/graph/parking.yaml': `${chosen}  agreed: { source: old, quote: Yes., of: ${JSON.stringify(/of: "?(\w+)/.exec(world.tree['.whycheck/graph/parking.yaml'] ?? '')?.[1])} }\n`, '.whycheck/sources/old.md': 'Who: Ania\nWhen: 2026-12-01\nWhere: a call\n\nYes.\n' }), answer: answers() });
  await check(bare, graph);
  assert.match(promptOf(bare.asked, 'words'), /nothing is written down, only where it was said: a call/);
});

const TWO = `${GRAPH}lost:\n  text: A lost ticket costs 80 zł.\n  from: [price]\n  chosen: The sum.\nnight:\n  text: The night is free.\n  from: [price]\n  chosen: All.\n`;
const sourcesOf = (tree: Record<string, string>): string[] => Object.keys(tree).filter((path) => path.startsWith('.whycheck/sources/2026')).map((path) => path.slice('.whycheck/sources/2026-12-26 '.length)).sort();

test('agree stops without what the person was shown, and writes nothing', async () => {
  const world = outside({ now: carPark({ '.whycheck/graph/parking.yaml': TWO }) });
  const before = { ...world.tree };
  for (const answers of ['', '  \n ']) await assert.rejects(agree(world, { who: 'Ania', words: 'Yes.', answers, names: ['lost'] }), (error: Stopped) => error.fault.next.includes('--answers "<what they were shown'));
  assert.deepEqual(world.tree, before);
});

test('agree writes what the person was shown as it was given, and adds nothing', async () => {
  const world = outside({ now: carPark({ '.whycheck/graph/parking.yaml': TWO }) });
  await agree(world, { who: 'Ania', words: 'Yes.', answers: 'Eighty for a „lost” ticket?\nAnd the night free?', names: ['lost', 'night'] });
  assert.equal(world.tree['.whycheck/sources/2026-12-26 Ania, lost.md'], 'Who: Ania\nWhen: 2026-12-26\nWhere: a talk with an agent\nAnswers: Eighty for a „lost” ticket? And the night free?\n\nYes.\n');
  await agree(world, { who: 'Ania', words: 'Leave src out.', answers: 'May src be left out?', names: ['covers'] });
  assert.match(world.tree['.whycheck/sources/2026-12-26 Ania, covers.md'] ?? '', /\nAnswers: May src be left out\?\n/);
});

test('words after other words about one matter are kept anew, and the same words twice in a row once', async () => {
  const world = outside({ now: carPark({ '.whycheck/graph/parking.yaml': TWO }) });
  const yes = (words: string, answers = 'Eighty?'): Promise<unknown> => agree(world, { who: 'Ania', words, answers, names: ['lost'] });
  for (const words of ['No.', 'Yes.', 'No.', 'No.']) await yes(words);
  assert.deepEqual(sourcesOf(world.tree), ['Ania, lost 2.md', 'Ania, lost 3.md', 'Ania, lost.md']);
  assert.match(world.tree['.whycheck/sources/2026-12-26 Ania, lost 3.md'] ?? '', /\n\nNo\.\n$/);
  assert.match(world.tree['.whycheck/graph/parking.yaml'] ?? '', /source: "2026-12-26 Ania, lost 3"/);
  await yes('No.', 'Ninety?');
  assert.equal(sourcesOf(world.tree).length, 4);
  const told = { who: 'Ania', matter: 'gate', where: 'a call', words: 'No.' };
  for (const words of ['No.', 'Yes.', 'No.', 'No.']) await add(world, { ...told, words });
  assert.equal(sourcesOf(world.tree).filter((name) => name.startsWith('Ania, gate')).length, 3);
});

test('an answer to a question after another answer is a new file', async () => {
  const asked = `${GRAPH}night:\n  text: The night is free.\n  from: [price]\n  asks: { text: Is the night free? }\n`;
  const world = outside({ now: carPark({ '.whycheck/graph/parking.yaml': asked }) });
  for (const words of ['No.', 'Yes.', 'No.']) {
    world.tree['.whycheck/graph/parking.yaml'] = asked;
    await say(world, { sentence: 'night', who: 'Ania', words });
  }
  assert.deepEqual(sourcesOf(world.tree), ['Ania, night 2.md', 'Ania, night 3.md', 'Ania, night.md']);
});

test('a reader of a quote under from sees what it answered', async () => {
  const letter = SOURCE.replace('Where: a letter\n', 'Where: a letter\nAnswers: Is the first hour 6 zł?\n');
  const words = async (now: World['now']): Promise<string> => {
    const world = outside({ now, answer: answers() });
    await check(world, graph);
    return promptOf(world.asked, 'words');
  };
  const prompt = await words(carPark({ '.whycheck/sources/letter.md': letter }));
  assert.match(prompt, /- "The first hour costs 6 zł\."\n {2}Answers: Is the first hour 6 zł\?/);
  assert.match(prompt, /a short yes, such as "Yes\.", stands for what was shown/);
  assert.doesNotMatch(await words(carPark()), /\n {2}Answers:/);
  const aside = (why: string): World['now'] => carPark({ '.whycheck/sources/letter.md': `${letter}Yes, at night too.\n`, '.whycheck/cuts/letter.yaml': `- { quote: "Yes, at night too.", why: ${why} }\n` });
  assert.match(await words(aside('background')), /PUT ASIDE as background:[^\n]*\n[^\n]*Yes, at night too\.[\s\S]*Answers: Is the first hour 6 zł\?\n[^\n]*>>>/);
});

test('with a gate of its own the repository is not asked to run whycheck hook', async () => {
  const own = carPark({ '.whycheck/config.yaml': 'covers: ["src/**"]\ngate: .husky/pre-commit\n' });
  const primed = (await prime(outside({ now: own }))).text;
  assert.doesNotMatch(primed, /whycheck hook/);
  assert.match(primed, /\.husky\/pre-commit/);
  const told = (await doctor(outside({ now: own }))).text;
  assert.doesNotMatch(told, /whycheck hook|NOT SET/);
  assert.match(told, /gate +\.husky\/pre-commit/);
  assert.match((await prime(outside({ now: carPark() }))).text, /when the gate is not set, whycheck hook sets it/);
  assert.match((await doctor(outside({ now: carPark() }))).text, /NOT SET: whycheck hook sets it/);
  for (const wrong of ['true', '""', '[a]']) await assert.rejects(prime(outside({ now: { '.whycheck/config.yaml': `covers: []\ngate: ${wrong}\n` } })), /gate/);
});

test('stories come from an independent version, wait for a yes, and a refusal is no yes', async () => {
  const telling = (question: Question): string => (question.prompt.includes('Give 14 calls') ? '[{"of":"price","name":"fee","args":[1]},{"of":"price","name":"fee","args":[2]}]' : question.prompt.includes('Tell each') ? '["Ania stays an hour and pays 6 zł.","Two hours cost 12 zł."]' : (answers()(question) ?? ''));
  const world = outside({ now: carPark({ '.whycheck/contracts/parking.md': 'fee(hours) -> grosze' }), functions: { 'build#fee': (hours: number) => hours * 600 }, answer: telling });
  const { text } = await stories(world, 'parking');
  assert.match(text, /1\. Ania stays an hour and pays 6 zł\.\n2\. Two hours/);
  const set = /accept (parking-\w+)/.exec(text)?.[1] ?? '';
  await assert.rejects(accept(world, { set: 'parking-0', who: 'Ania', words: 'Yes.', except: null, shown: null }), /another set of stories waits/);
  assert.match((await accept(world, { set, who: 'Ania', words: 'The second is wrong.', except: '2', shown: null })).text, /accepted +1 of 2/);
  world.tree['.whycheck/cuts/2026-12-26 Ania, stories of parking.yaml'] = '- { quote: The second is wrong., why: wish }\n';
  await check(world, graph);
  assert.match(promptOf(world.asked, 'words'), /SHOWN TO A PERSON:[\s\S]*Ania stays an hour[\s\S]*THE PERSON SAID:[\s\S]*The second is wrong/);
});

const FOUR = '.whycheck/stories/parking.jsonl';
const fourStories = (): { world: ReturnType<typeof outside>; set: () => Promise<string> } => {
  const told = ['One.', 'Two.', 'Three.', 'Four.'].map((story, index) => `${JSON.stringify({ of: 'price', story, at: 'src/fee.js#fee', args: [index], gives: index * 600 })}\n`).join('');
  const world = outside({ now: carPark({ '.whycheck/contracts/parking.md': 'fee(hours) -> grosze', [FOUR]: told }) });
  return { world, set: async () => /accept (parking-\w+)/.exec((await stories(world, 'parking')).text)?.[1] ?? '' };
};
const sourceOf = (world: ReturnType<typeof outside>, part: string): string => Object.entries(world.tree).find(([path, text]) => path.startsWith('.whycheck/sources/') && text.includes(part))?.[1] ?? '';

test('only the stories a person saw are listed and accepted, and the others go on waiting', async () => {
  const { world, set } = fourStories();
  const unseen = (world.tree[FOUR] ?? '').split('\n').filter((line) => /One|Three/.test(line));
  const { text } = await accept(world, { set: await set(), who: 'Ania', words: 'Four is wrong.', except: '4', shown: '4, 2' });
  assert.match(text, /accepted +1 of 2 stories of parking\nwaiting +2 stories that were not shown: whycheck stories parking/);
  assert.match(sourceOf(world, 'Four is wrong.'), /^Answers: 2\. Two\. 4\. Four\.$/m);
  const kept = (world.tree[FOUR] ?? '').split('\n').filter((line) => line !== '');
  assert.deepEqual(kept.filter((line) => !line.includes('"yes"')), unseen);
  assert.deepEqual(kept.filter((line) => line.includes('"yes"')).map((line) => (JSON.parse(line) as { story: string }).story), ['Two.']);
  assert.match((await stories(world, 'parking')).text, /^1\. One\.\n2\. Three\.\n\n/);
  assert.match((await accept(world, { set: await set(), who: 'Ania', words: 'Yes.', except: null, shown: null })).text, /accepted +2 of 2 stories of parking\n$/);
});

test('a number that is no story, or an exception that was not shown, stops accept before anything is written', async () => {
  const { world, set } = fourStories();
  const name = await set();
  const before = JSON.stringify(world.tree);
  const wrong: [string | null, string | null, RegExp][] = [
    [null, '5', /--shown 5/], [null, '0', /--shown 0/], [null, '', /--shown/], [null, 'two', /--shown two/], [null, '1,,2', /--shown/], [null, '1.5', /--shown 1\.5/],
    ['5', null, /--except 5/], ['', null, /--except/], ['two', null, /--except two/], ['1,', null, /--except/], ['3', '1,2', /--except 3/],
  ];
  for (const [except, shown, names] of wrong) {
    await assert.rejects(accept(world, { set: name, who: 'Ania', words: 'Yes.', except, shown }), (error: Stopped) => names.test(error.fault.where), `${except} ${shown}`);
  }
  assert.equal(JSON.stringify(world.tree), before);
});

test('words that newer words took back stand under OLD, and those that take them back under NEWER', async () => {
  const said = (asked: string, words: string): string => `Who: Director\nWhen: 2026-10-05\nWhere: a letter\nAnswers: ${asked}\n\n${words}\n`;
  const sources = { '.whycheck/sources/night.md': said('And at night?', 'At night it is free.'), '.whycheck/sources/later.md': said('Is the night still free?', 'No, not any more.') };
  const now = carPark({ ...sources, '.whycheck/cuts/night.yaml': '- { quote: At night it is free., why: { source: later, quote: "No, not any more." } }\n' });
  const world = outside({ now, answer: answers() });
  await check(world, graph);
  const prompt = promptOf(world.asked, 'words');
  assert.match(prompt, /PUT ASIDE as taken back by newer words:\nOLD: <<<[^\n]*\nAt night it is free\.\nAnswers: And at night\?\n[^\n]*>>>[^\n]*\nNEWER: <<<[^\n]*\nNo, not any more\.\nAnswers: Is the night still free\?\n[^\n]*>>>/);
});

test('diff names the changed sentence behind a call, or nobody', async () => {
  const jsonl = { '.whycheck/examples/parking.jsonl': '{"of":"price","graph":"x","at":"src/fee.js#fee","args":[1],"gives":1}\n' };
  const functions = { 'src/fee.js#fee': () => 500, 'base/src/fee.js#fee': () => 600 };
  const before = carPark(jsonl);
  assert.match((await diff(outside({ now: before, before, functions }), { base: null, all: false })).text, /fee\(1\) +600 -> 500 +nobody asked/);
  assert.match((await diff(outside({ now: { ...before, '.whycheck/graph/parking.yaml': GRAPH.replace('6.00', '5.00') }, before, functions }), { base: null, all: false })).text, /600 -> 500 +price/);
});

test('explain goes from a helper to the sentence it serves', async () => {
  const world = outside({ now: carPark({ 'src/fee.js': 'const six = () => 6;\nexport const fee = (h) => h * six();\n' }) });
  assert.match((await explain(world, 'src/fee.js#six')).text, /^price +approved, kept\n[\s\S]*Director, 2026-10-05/);
  await assert.rejects(explain(world, 'prise'), /it is no sentence/);
});

test('init writes settings that can be read, once, and the gate is set once', async () => {
  const world = outside({ now: {} });
  await init(world, []);
  assert.match((await check(world, graph)).text, /PASS +0 sentences/);
  await assert.rejects(init(world, []), /already there/);
  assert.match((await hook(world, null)).text, /a commit passes only when/);
  assert.match(world.tree.hook ?? '', /^#!\/bin\/sh\n[\s\S]*whycheck check --commit \|\| exit 1/);
  assert.match((await hook(world, null)).text, /is set in/);
  world.tree.hook = '#!/bin/sh\nnpm test\n';
  await assert.rejects(hook(world, null), /another hook already/);
});

test('the gate names the folder of a graph that lies elsewhere, and only a hook of Whycheck itself is written anew', async () => {
  const world = outside({ now: carPark() });
  await hook(world, null);
  assert.match((await hook(world, "/srv/Ania's graphs/car park")).text, /a commit passes only when/);
  assert.ok(world.tree.hook?.includes(`\n  whycheck check --commit --scope '/srv/Ania'\\''s graphs/car park' || exit 1\n`), world.tree.hook);
  assert.match((await hook(world, "/srv/Ania's graphs/car park")).text, /is set in/);
  world.tree.hook = '#!/bin/sh\nnpm test\nwhycheck check --commit || exit 1\n';
  const mixed = world.tree.hook;
  await assert.rejects(hook(world, '/graphs'), (error: Stopped) => error.fault.next.includes("--scope '/graphs'"));
  assert.equal(world.tree.hook, mixed);
  assert.match((await hook(world, null)).text, /is set in/);
});

test('a sentence holds only in its period', async () => {
  const world = outside({ now: carPark({ '.whycheck/graph/parking.yaml': `${GRAPH}  during: { since: 2027-01-01, until: 2027-03-31 }\n` }), answer: answers() });
  await check(world, graph);
  assert.ok(world.asked.some(({ system }) => system.includes('The first hour costs 6.00 zł. (holds from 2027-01-01 to 2027-03-31)')));
});

test('a meaning that decides something is a fault, and meanings reach who builds', async () => {
  const now = carPark({ '.whycheck/terms.yaml': 'first hour: { means: Any started hour except at night., not: [start] }\nnight: { means: The dark hours. }\n', '.whycheck/contracts/parking.md': 'fee(hours) -> grosze' });
  assert.match(await look({ now, before: carPark(), answer: answers({ terms: '[{"n":0,"why":"nights are left out"}]' }) }), /term +first hour\n +why: +it decides something: nights are left out/);
  assert.match((await prime(outside({ now }))).text, /- first hour: Any started hour except at night\. Not: start\./);
  const world = outside({ now, before: carPark(), functions: { 'src/fee.js#fee': () => 1, 'build#fee': () => 1 }, answer: answers({ together: '{"exclude":[],"open":[],"calls":[{"n":0,"name":"fee","args":[1]}]}' }) });
  await check(world, { ...graph, graph: false });
  assert.match(promptOf(world.asked, 'build'), /WHAT WORDS MEAN here:\nfirst hour: Any/);
  assert.doesNotMatch(promptOf(world.asked, 'build'), /dark hours/);
});

test('the version to compare with is asked for while the sentences are read, and nobody waits for it', async () => {
  const now = carPark({ '.whycheck/contracts/parking.md': 'fee(hours) -> grosze' });
  const world = outside({ now, answer: (question) => (kindOf(question) === 'build' ? null : answers()(question)) });
  assert.equal((await check(world, graph)).exit, 0);
  const { text, exit } = await withQuestions(world.models, () => check(world, graph));
  assert.equal(exit, 0);
  assert.match(text, /needed later: \d\n[\s\S]*in the background/);
});

test('prime fits on a page, and the text under a message is not there without a sentence', async () => {
  const { text } = await prime(outside({ now: carPark() }));
  assert.match(text, /1 sentence, 0 areas with a contract, 0 questions, 0 choices without a yes/);
  assert.ok(text.split('\n').length < 40);
  assert.match((await onMessage(outside({ now: carPark() }))).text, /^Whycheck\. Do this before you answer/);
  assert.equal((await onMessage(outside({ now: { '.whycheck/config.yaml': 'covers: []' } }))).text, '');
});
