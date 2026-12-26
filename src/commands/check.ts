import { areasTouched, changedArea } from '../core/checks/areas-touched.ts';
import { withoutConsent } from '../core/checks/consent.ts';
import { splitDebt } from '../core/checks/debt.ts';
import { brokenExamples, isFresh, staleExamples } from '../core/checks/examples.ts';
import { unreadFragments, wrongCuts } from '../core/checks/fates.ts';
import { missingPlaces, unaskedNames } from '../core/checks/places.ts';
import { wrongQuotes } from '../core/checks/quotes.ts';
import { withoutReason } from '../core/checks/reasons.ts';
import { editedSources } from '../core/checks/sources.ts';
import { differences, unaskedDifferences } from '../core/checks/unasked.ts';
import type { Example } from '../core/examples/example.ts';
import { callKey, resultText } from '../core/examples/example.ts';
import type { Answer, Fault } from '../core/report/fault.ts';
import { faultText } from '../core/report/fault.ts';
import type { Outside } from '../ports/outside.ts';
import type { Change } from '../steps/find-change.ts';
import { findChange } from '../steps/find-change.ts';
import type { Insides } from '../steps/read-insides.ts';
import { readInsides, unanswered } from '../steps/read-insides.ts';

export interface CheckOptions {
  base: string | null;
  full: boolean;
}

function graphFaults({ before, now, touched, full }: Change): Fault[] {
  const sentences = [...now.graph.values()].filter(({ name }) => touched.has(name));
  const fresh = [...now.sources.values()].filter(({ name }) => full || !before.sources.has(name));
  const unread = fresh.flatMap((source) => unreadFragments(source, [...now.graph.values()], now.cuts));
  const old = [...before.sources.values()].flatMap((source) => unreadFragments(source, [...now.graph.values()], now.cuts));
  return [
    ...editedSources(before.sources, now.sources),
    ...wrongQuotes(sentences, now.sources),
    ...wrongCuts(now.cuts, now.sources),
    ...splitDebt(unread, old).fresh,
    ...withoutReason(sentences, now.graph),
    ...withoutConsent(sentences),
  ];
}

async function exampleFaults({ product }: Outside, change: Change): Promise<{ faults: Fault[]; ran: number }> {
  const { before, now, copy, touched, files, codeNow, full } = change;
  const areas = full ? now.areas : areasTouched(now.areas, before.areas, { touched, files, code: codeNow });
  const examples = now.examples.filter((one) => areas.some(({ name }) => name === one.area) && isFresh(one, areas));
  const results = await product.run('', examples, now.settings);
  const known = new Map(before.examples.map((one) => [callKey(one), resultText(one.result)]));
  const suspect = (one: Example): boolean => known.get(callKey(one)) !== resultText(one.result) && !areas.some((area) => area.name === one.area && changedArea(area, before.areas));
  const doubted = examples.filter(suspect);
  const was = copy === null ? doubted.map(() => null) : await product.run(copy, doubted, now.settings);
  const moved = differences(doubted, was, doubted.map((one) => results[examples.indexOf(one)] ?? null));
  const broken = brokenExamples(examples.map((example, index) => ({ example, result: results[index] ?? null })));
  return { faults: [...staleExamples(areas, now.examples), ...broken, ...unaskedDifferences(moved, new Set())], ran: examples.length };
}

const MOST_SHOWN = 5;

function shownFaults(faults: readonly Fault[]): string {
  return [...Map.groupBy(faults, ({ kind, where }) => `${kind}\n${where}`).values()].map((group) => {
    const more = group.length - MOST_SHOWN;
    return `${group.slice(0, MOST_SHOWN).map(faultText).join('\n')}${more > 0 ? `   and ${more} more of the same\n` : ''}`;
  }).join('\n');
}

export async function check(outside: Outside, { base, full }: CheckOptions): Promise<Answer> {
  const change = await findChange(outside, base, full);
  const { before, now, codeBefore, codeNow, touched } = change;
  const { gone, toBuild } = missingPlaces(now.graph, codeBefore, codeNow);
  const names = splitDebt(unaskedNames(now.graph, codeNow.names), unaskedNames(before.graph, codeBefore.names));
  const examples = await exampleFaults(outside, change);
  const faults = [...graphFaults(change), ...gone, ...names.fresh, ...examples.faults];
  // Reading costs money, so it waits until a program finds nothing more.
  const nothing: Insides = { faults: [], read: 0, silent: [] };
  const insides = faults.length === 0 ? await readInsides(outside, change) : nothing;
  const all = [...faults, ...insides.faults];
  const silent = unanswered(insides.silent);
  const word = all.length > 0 ? `FAIL   ${all.length} faults;` : silent.length > 0 ? 'STOPPED  ' : 'PASS  ';
  const counts = [`${touched.size} sentences`, `${examples.ran} examples`, faults.length === 0 ? `${insides.read} files read` : 'insides read once these are mended'];
  const rest = [toBuild.length > 0 ? `to be built ${toBuild.length}` : '', names.debt.length > 0 ? `debt ${names.debt.length} names` : ''].filter((one) => one !== '');
  const shown = shownFaults([...all, ...silent]);
  return { text: `${shown}${shown === '' ? '' : '\n'}whycheck: ${word} ${[counts.join(', '), ...rest].join('; ')}\n`, exit: all.length > 0 ? 1 : silent.length > 0 ? 2 : 0 };
}
