import type { Call } from '../core/examples/example.ts';
import { placeIn } from '../core/graph/areas.ts';
import type { Area } from '../core/graph/areas.ts';
import type { Sentence } from '../core/graph/sentence.ts';
import { meaningChanged } from '../core/graph/touched.ts';
import { jsonIn, listIn, pointsAt, textsIn, word } from '../core/prompts/answer.ts';
import { wholeSystem } from '../core/prompts/compile.ts';
import { togetherPrompt } from '../core/prompts/together.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { groupsOf, judged, remembered, together } from '../core/verdicts/judged.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { verdictLine } from '../core/verdicts/verdicts.ts';
import type { Outside } from '../ports/outside.ts';
import { confirmed } from './confirmed.ts';
import type { Change } from './find-change.ts';

const AT_ONCE = 12;
const KEYS = ['exclude', 'open', 'calls'];

interface Group {
  sentences: readonly Sentence[];
  areas: readonly Area[];
  system: string;
  prompt: string;
}

// The sentences that say something new, and all of an area whose places can be called from now on.
function toRead({ before, now, full }: Change): ReadonlySet<string> {
  const callable = now.areas.filter(({ name }) => !before.areas.some((old) => old.name === name)).flatMap(({ own }) => own.map(({ name }) => name));
  return full ? new Set(now.graph.keys()) : new Set([...meaningChanged(before.graph, now.graph), ...callable]);
}

function groupsIn(change: Change, names: ReadonlySet<string>): Group[] {
  const { now } = change;
  const changed = toRead(change);
  const all = [...now.graph.values()].filter(({ name }) => changed.has(name) && names.has(name));
  const system = wholeSystem(now.graph, now.terms);
  return groupsOf(all, AT_ONCE).map((sentences) => {
    const areas = now.areas.filter(({ name }) => sentences.some(({ area }) => area === name));
    return { sentences, areas, system, prompt: togetherPrompt(sentences, areas) };
  });
}

async function answerTo({ models }: Outside, { sentences, system, prompt }: Group): Promise<unknown> {
  const fits = (read: unknown): boolean => pointsAt(read, sentences.length, KEYS);
  const read = jsonIn((await models.ask({ who: 'strong', shape: 'object', fits, system, prompt })) ?? '', '{');
  return fits(read) ? read : null;
}

function lineOf(change: Change): (one: Sentence) => string {
  const system = wholeSystem(change.now.graph, change.now.terms);
  // With a contract more is asked about a sentence: whether it leaves a result open.
  return ({ name, area }) => verdictLine('together', JSON.stringify([system, name, ...change.now.areas.filter((one) => one.name === area).map(({ contract }) => contract)]));
}

// Can the new sentences be kept together with all the others, and do they leave nothing open?
export async function readTogether(outside: Outside, change: Change, verdicts: Verdicts): Promise<Judged> {
  const line = lineOf(change);
  const { ask, known } = remembered([...change.now.graph.values()].map((one) => ({ one, line: line(one) })), verdicts);
  const read = await Promise.all(groupsIn(change, new Set(ask.map(({ one }) => one.name))).map(async (group) => {
    const answer = await answerTo(outside, group);
    if (answer === null) return judged({ silent: group.sentences.map(({ name }) => name) });
    const apart = listIn(answer, 'exclude').map((one) => ({ n: one.n as number, text: `it cannot be kept together with ${textsIn(one, 'with').join(', ')}: ${word(one.situation)}` }));
    const open = listIn(answer, 'open').map((one) => ({ n: one.n as number, text: `nothing says what ${word(one.field)} is: ${word(one.case)}` }));
    return confirmed(outside, `${group.system}\n\n${group.prompt}`, [...apart, ...open], group.sentences.map((one) => ({
      line: line(one), where: one.name,
      fault: (why) => ({ kind: why.startsWith('nothing says') ? 'open' : 'excludes', where: one.name, why, next: why.startsWith('nothing says') ? 'propose what happens, put it under chosen, and ask for a yes' : 'ask a person which one holds' }),
    })));
  }));
  const changed = toRead(change);
  return together([judged({ faults: known.faults.filter(({ where }) => changed.has(where)) }), ...read]);
}

export interface Limits {
  calls: (Call & { area: string; of: string })[];
  // The areas whose question has no answer yet.
  silent: string[];
}

// The calls at the limits of the changed sentences, from the same answers.
export async function callsAtLimits(outside: Outside, change: Change): Promise<Limits> {
  const groups = groupsIn(change, new Set(change.now.graph.keys()));
  const answers = await Promise.all(groups.filter(({ areas }) => areas.length > 0).map(async (group) => ({ group, answer: await answerTo(outside, group) })));
  const calls = answers.flatMap(({ group, answer }) => listIn(answer, 'calls').flatMap((one) => {
    const sentence = group.sentences[one.n as number];
    const area = group.areas.find(({ name }) => name === sentence?.area);
    const at = area === undefined ? null : placeIn(area, word(one.name));
    return sentence === undefined || area === undefined || at === null || !Array.isArray(one.args) ? [] : [{ area: area.name, of: sentence.name, at, args: one.args as unknown[] }];
  }));
  return { calls, silent: answers.flatMap(({ group, answer }) => (answer === null ? group.areas.map(({ name }) => name) : [])) };
}
