import { withoutConsent } from '../core/checks/consent.ts';
import { leftOut } from '../core/checks/covered.ts';
import { isOwn, splitDebt } from '../core/checks/debt.ts';
import { lostFragments, unreadFragments, wrongCuts } from '../core/checks/fates.ts';
import { missingPlaces, unaskedNames } from '../core/checks/places.ts';
import { wrongQuotes } from '../core/checks/quotes.ts';
import { withoutReason } from '../core/checks/reasons.ts';
import { editedSources } from '../core/checks/sources.ts';
import { vanished } from '../core/checks/vanished.ts';
import { wrongTerms } from '../core/graph/terms.ts';
import type { Fault } from '../core/report/fault.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { together } from '../core/verdicts/judged.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { FAILED, VERDICTS, readVerdicts, verdictsText } from '../core/verdicts/verdicts.ts';
import type { Outside } from '../ports/outside.ts';
import type { Change } from './find-change.ts';
import { areasChanged } from './find-change.ts';

// What a program alone sees wrong with the sentences, their words and what guards them.
export function graphFaults({ before, now, touched, codeNow, full }: Change): Fault[] {
  const all = [...now.graph.values()];
  const sentences = all.filter(({ name }) => touched.has(name));
  const fresh = [...now.sources.values()].filter(({ name }) => full || !before.sources.has(name));
  const unread = fresh.flatMap((source) => unreadFragments(source, all, now.cuts));
  const old = [...before.sources.values()].flatMap((source) => unreadFragments(source, all, now.cuts));
  return [
    ...editedSources(before.sources, now.sources), ...wrongQuotes(sentences, now.sources), ...wrongCuts(now.cuts, now.sources, now.graph),
    ...splitDebt(unread, old).fresh, ...lostFragments(before, now), ...withoutReason(sentences, now.graph), ...withoutConsent(sentences),
    ...wrongTerms(now.terms, now.graph), ...vanished(before, now), ...leftOut(codeNow.files, before.settings, now.settings),
  ];
}

export function nameFaults({ before, now, codeBefore, codeNow }: Change): { faults: Fault[]; debt: Fault[]; toBuild: string[] } {
  const { gone, toBuild } = missingPlaces(now.graph, codeBefore, codeNow);
  const names = splitDebt(unaskedNames(now.graph, codeNow.names), unaskedNames(before.graph, codeBefore.names));
  return { faults: [...gone, ...names.fresh], debt: names.debt, toBuild };
}

export function verdictsNow({ files }: Outside): Verdicts {
  return readVerdicts(files.read(VERDICTS), files.read(FAILED));
}

export function keepVerdicts(outside: Outside, passed: readonly string[], failed: Judged['failed']): void {
  const known = verdictsNow(outside);
  if (passed.some((line) => !known.passed.has(line))) outside.files.write(VERDICTS, verdictsText([...known.passed, ...passed]));
  if (failed.length > 0) outside.files.write(FAILED, JSON.stringify([...known.failed, ...failed]));
}

export type Reader = (outside: Outside, change: Change, verdicts: Verdicts) => Promise<Judged>;

export async function read(outside: Outside, change: Change, readers: readonly Reader[]): Promise<Judged> {
  const verdicts = verdictsNow(outside);
  const all = together(await Promise.all(readers.map((one) => one(outside, change, verdicts))));
  keepVerdicts(outside, all.passed, all.failed);
  return all;
}

// With --full everything is looked at, and what the change did not bring is debt: it is shown, and stops nothing.
export function sorted(change: Change, faults: readonly Fault[], debt: readonly Fault[]): { faults: Fault[]; debt: Fault[] } {
  const { full, own, before, now, copy } = change;
  if (!full || copy === null) return { faults: [...faults], debt: [] };
  const areas = new Set(areasChanged(change).map(({ name }) => name));
  const sources = new Set([...now.sources.keys()].filter((name) => !before.sources.has(name)));
  const mine = (one: Fault): boolean => one.old !== true && (['edited', 'gone', 'differs'].includes(one.kind) || isOwn(one, { ...own, areas, sources }));
  return { faults: faults.filter(mine), debt: [...faults.filter((one) => !mine(one)), ...debt] };
}
