import type { Sentence } from '../core/graph/sentence.ts';
import { meaningChanged } from '../core/graph/touched.ts';
import { jsonIn, listIn, textsIn, word } from '../core/prompts/answer.ts';
import { coversPrompt, toldPrompt, wholePrompt, wholeSystem } from '../core/prompts/compile.ts';
import { TOLD } from '../core/sieve/questions.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { groupsOf, judged, remembered, together } from '../core/verdicts/judged.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { isJudged, verdictLine } from '../core/verdicts/verdicts.ts';
import type { Outside } from '../ports/outside.ts';
import type { Change } from './find-change.ts';

const AT_ONCE = 6;
const TOLD_LIMIT = 0.3;

function isWhole(read: unknown): read is { exclude: unknown[]; think: unknown[] } {
  return typeof read === 'object' && read !== null && 'exclude' in read && Array.isArray(read.exclude) && 'think' in read && Array.isArray(read.think);
}

// Can every new sentence be kept together with all the others?
export async function readWhole({ models }: Outside, { before, now, full }: Change, verdicts: Verdicts): Promise<Judged> {
  const changed = full ? new Set(now.graph.keys()) : meaningChanged(before.graph, now.graph);
  const system = wholeSystem(now.graph, now.terms);
  const line = (one: Sentence): string => verdictLine('whole', JSON.stringify([system, one.name]));
  const { ask, known } = remembered([...now.graph.values()].filter((one) => changed.has(one.name)).map((one) => ({ one, line: line(one) })), verdicts);
  const asked = ask.map(({ one }) => one);
  const gone = [...before.graph.keys()].filter((name) => !now.graph.has(name));
  const read = await Promise.all(groupsOf(asked, AT_ONCE).map(async (group) => {
    const answer = jsonIn((await models.ask({ who: 'strong', shape: 'object', fits: isWhole, system, prompt: wholePrompt(group) })) ?? '', '{');
    if (!isWhole(answer)) return judged({ silent: group.map(({ name }) => name) });
    const at = (one: Record<string, unknown>): Sentence | undefined => (typeof one.n === 'number' ? group[one.n] : undefined);
    const apart = listIn(answer, 'exclude').flatMap((one) => {
      const sentence = at(one);
      return sentence === undefined ? [] : [{ name: sentence.name, others: textsIn(one, 'with').join(', '), situation: word(one.situation) }];
    });
    const linked = (name: string, other: string): boolean => now.graph.get(other)?.parents.includes(name) === true;
    const think = listIn(answer, 'think').flatMap((one) => {
      const [sentence, name] = [at(one), word(one.name)];
      return sentence === undefined || !now.graph.has(name) || linked(sentence.name, name) || !before.graph.has(sentence.name) ? [] : [`${name}: think it over because "${sentence.name}" changed, and link the two if it depends on it. ${word(one.why)}`];
    });
    const faults = apart.map(({ name, others, situation }) => ({ kind: 'excludes', where: name, why: `it cannot be kept together with ${others}: ${situation}`, next: 'ask a person which one holds' }));
    return judged({
      faults,
      failed: group.filter(({ name }) => apart.some((one) => one.name === name)).map((one) => [line(one), faults.filter(({ where }) => where === one.name)]),
      passed: group.filter(({ name }) => !apart.some((one) => one.name === name)).map(line),
      notes: think,
    });
  }));
  const below = [...before.graph.values()].filter(({ name, parents }) => now.graph.has(name) && parents.some((parent) => gone.includes(parent)));
  return together([known, ...read, judged({ notes: below.map(({ name }) => `${name}: a sentence it followed from is gone`) })]);
}

// Do the sentences of an area decide every value of its results?
export async function readCovers({ models }: Outside, { before, now, full }: Change, verdicts: Verdicts): Promise<Judged> {
  const asked = now.areas.filter(({ name, hash }) => full || before.areas.find((one) => one.name === name)?.hash !== hash).map((area) => ({ area, line: verdictLine('covers', coversPrompt(area)) }));
  const { ask, known } = remembered(asked, verdicts);
  return together([known, ...(await Promise.all(ask.map(async ({ area, line }) => {
    const found = jsonIn((await models.ask({ who: 'strong', shape: 'list', system: 'You find what a set of rules leaves open.', prompt: coversPrompt(area) })) ?? '', '[');
    if (!Array.isArray(found)) return judged({ silent: [area.name] });
    const open = found as { field?: unknown; case?: unknown }[];
    const faults = open.map((one) => ({ kind: 'open', where: area.name, why: `nothing says what ${word(one.field)} is: ${word(one.case)}`, next: 'propose a sentence, put it under chosen, and ask for a yes' }));
    return judged(faults.length === 0 ? { passed: [line] } : { faults, failed: [[line, faults]] });
  })))]);
}

// Was something put aside as background although it says how things are to work?
export async function readBackground({ models, sieve }: Outside, { before, now, full }: Change, verdicts: Verdicts): Promise<Judged> {
  const asked = now.cuts.filter(({ source, quote, why }) => why === 'background' && (full || !before.cuts.some((one) => one.source === source && one.quote === quote && one.why === why))).map((one) => ({ ...one, line: verdictLine('background', one.quote) })).filter(({ line }) => !isJudged(verdicts, line));
  const { settings } = now;
  const scores = await Promise.all(asked.map(async ({ quote }) => (settings.private ? null : ((await sieve.ask(settings.decisions.model, { fragment: quote }, { told: TOLD }))?.told ?? null))));
  const doubted = asked.filter((_, index) => (scores[index] ?? 1) >= TOLD_LIMIT);
  if (doubted.length === 0) return judged({ passed: asked.map(({ line }) => line) });
  const found = jsonIn((await models.ask({ who: 'strong', shape: 'list', system: 'You read what people said.', prompt: toldPrompt(doubted.map(({ quote }) => quote)) })) ?? '', '[');
  if (!Array.isArray(found)) return judged({ silent: doubted.map(({ source }) => source) });
  const told = doubted.filter((_, index) => found.includes(index));
  return judged({ faults: told.map(({ source, quote }) => ({ kind: 'background', where: source, why: `"${quote}" says how something is to work`, next: 'write its sentence, or cut it for another reason' })), passed: asked.filter((one) => !told.includes(one)).map(({ line }) => line) });
}
