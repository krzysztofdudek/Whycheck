import { withoutConsent } from '../core/checks/consent.ts';
import { areasTouched } from '../core/checks/areas-touched.ts';
import { isOwn, splitDebt } from '../core/checks/debt.ts';
import { unreadFragments, wrongCuts } from '../core/checks/fates.ts';
import { missingPlaces, unaskedNames } from '../core/checks/places.ts';
import { wrongQuotes } from '../core/checks/quotes.ts';
import { withoutReason } from '../core/checks/reasons.ts';
import { termNotes, wrongTerms } from '../core/graph/terms.ts';
import { editedSources } from '../core/checks/sources.ts';
import type { Answer, Fault } from '../core/report/fault.ts';
import { faultText } from '../core/report/fault.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { judged, together, unanswered } from '../core/verdicts/judged.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { FAILED, VERDICTS, readVerdicts, verdictsText } from '../core/verdicts/verdicts.ts';
import type { Outside } from '../ports/outside.ts';
import { askAssistant } from '../steps/ask-assistant.ts';
import { checkScreens } from '../steps/check-screens.ts';
import { readFaithful } from '../steps/faithful.ts';
import type { Change } from '../steps/find-change.ts';
import { findChange } from '../steps/find-change.ts';
import { readChanges, readKept } from '../steps/read-changes.ts';
import { readInsides } from '../steps/read-insides.ts';
import { readTermsChanged } from '../steps/read-terms.ts';
import { readBackground, readCovers, readWhole } from '../steps/read-whole.ts';
import { runExamples } from '../steps/run-examples.ts';

export interface CheckOptions {
  base: string | null;
  full: boolean;
  // Only the sentences, before any code is written for them.
  graph: boolean;
}

const MOST_SHOWN = 5;

function graphFaults({ before, now, touched, full }: Change): Fault[] {
  const sentences = [...now.graph.values()].filter(({ name }) => touched.has(name));
  const fresh = [...now.sources.values()].filter(({ name }) => full || !before.sources.has(name));
  const unread = fresh.flatMap((source) => unreadFragments(source, [...now.graph.values()], now.cuts));
  const old = [...before.sources.values()].flatMap((source) => unreadFragments(source, [...now.graph.values()], now.cuts));
  return [...editedSources(before.sources, now.sources), ...wrongQuotes(sentences, now.sources), ...wrongCuts(now.cuts, now.sources), ...splitDebt(unread, old).fresh, ...withoutReason(sentences, now.graph), ...wrongTerms(now.terms, now.graph)];
}

function shownFaults(faults: readonly Fault[]): string {
  return [...Map.groupBy(faults, ({ kind, where }) => `${kind}\n${where}`).values()].map((group) => {
    const more = group.length - MOST_SHOWN;
    return `${group.slice(0, MOST_SHOWN).map(faultText).join('\n')}${more > 0 ? `   and ${more} more of the same\n` : ''}`;
  }).join('\n');
}

async function codeFaults(outside: Outside, change: Change): Promise<{ faults: Fault[]; silent: string[]; counts: string[]; debt: Fault[] }> {
  const { before, now, codeBefore, codeNow } = change;
  const { gone, toBuild } = missingPlaces(now.graph, codeBefore, codeNow);
  const names = splitDebt(unaskedNames(now.graph, codeNow.names), unaskedNames(before.graph, codeBefore.names));
  const [ran, screens] = await Promise.all([runExamples(outside, change), checkScreens(outside, change)]);
  const counts = [`${ran.examples} examples`, ran.stories > 0 ? `${ran.stories} stories` : '', ran.worlds > 0 ? `${ran.worlds} odd situations` : '', screens.drawn > 0 ? `${screens.drawn} screens` : '', toBuild.length > 0 ? `to be built ${toBuild.length}` : '', names.debt.length > 0 ? `debt ${names.debt.length} names` : ''];
  return { faults: [...gone, ...names.fresh, ...ran.faults, ...screens.faults], silent: screens.silent, counts: counts.filter((one) => one !== ''), debt: names.debt };
}

type Reader = (outside: Outside, change: Change, verdicts: Verdicts) => Promise<Judged>;
const OF_GRAPH: readonly Reader[] = [readFaithful, readWhole, readCovers, readBackground, readTermsChanged];
const OF_CODE: readonly Reader[] = [readInsides, readChanges, readKept, askAssistant];

async function read(outside: Outside, change: Change, readers: readonly Reader[]): Promise<Judged> {
  const verdicts = readVerdicts(outside.files.read(VERDICTS), outside.files.read(FAILED));
  const all = together(await Promise.all(readers.map((one) => one(outside, change, verdicts))));
  if (all.passed.length > 0) outside.files.write(VERDICTS, verdictsText([...verdicts.passed, ...all.passed]));
  if (all.failed.length > 0) outside.files.write(FAILED, JSON.stringify([...verdicts.failed, ...all.failed]));
  return all;
}

// With --full everything is looked at, and what the change did not bring is debt: it is shown, and stops nothing.
function sorted(change: Change, faults: readonly Fault[], debt: readonly Fault[]): { faults: Fault[]; debt: Fault[] } {
  const { full, own, before, now, codeNow, copy } = change;
  if (!full || copy === null) return { faults: [...faults], debt: [] };
  const areas = new Set(areasTouched(now.areas, before.areas, { ...own, code: codeNow }).map(({ name }) => name));
  const sources = new Set([...now.sources.keys()].filter((name) => !before.sources.has(name)));
  const mine = (one: Fault): boolean => one.old !== true && (one.kind === 'edited' || one.kind === 'gone' || isOwn(one, { ...own, areas, sources }));
  return { faults: faults.filter(mine), debt: [...faults.filter((one) => !mine(one)), ...debt] };
}

function verdict(faults: number, waits: boolean, silent: number): string {
  if (faults > 0) return `FAIL   ${faults} faults;`;
  if (waits) return 'NOT YET, questions wait;';
  return silent > 0 ? 'STOPPED  ' : 'PASS  ';
}

// A program looks first. The models read the sentences once a program finds nothing wrong with them, and the code once nothing else is wrong, because reading costs money and what is mended is read anew.
export async function check(outside: Outside, { base, full, graph }: CheckOptions): Promise<Answer> {
  const change = await findChange(outside, base, full);
  const written = graphFaults(change);
  const consent = withoutConsent([...change.now.graph.values()].filter(({ name }) => change.touched.has(name)));
  const said = sorted(change, written, []).faults.length === 0 ? await read(outside, change, OF_GRAPH) : judged({});
  const code = graph ? { faults: [], silent: [], counts: [], debt: [] } : await codeFaults(outside, change);
  const first = sorted(change, [...written, ...said.faults, ...consent, ...code.faults], code.debt);
  const last = graph || first.faults.length > 0 || said.silent.length > 0 ? judged({}) : await read(outside, change, OF_CODE);
  const second = sorted(change, last.faults, []);
  const [faults, debt] = [[...first.faults, ...second.faults], [...first.debt, ...second.debt]];
  const waits = outside.models.waiting().length > 0;
  // What a question waits for stands in the list of questions.
  const silent = unanswered(waits ? code.silent : [...said.silent, ...code.silent, ...last.silent]);
  const wait = !graph && first.faults.length > 0 ? ['the code is read once these are mended'] : [];
  const notes = [...termNotes(change.now.terms, change.now.graph, change.touched), ...said.notes].map((one) => `think over  ${one}\n`).join('');
  const old = debt.length === 0 ? '' : `debt, not from this change: ${debt.length}\n\n${shownFaults(debt)}`;
  const shown = [old, shownFaults([...faults, ...silent]), notes].filter((one) => one !== '').join('\n');
  return { text: `${shown}${shown === '' ? '' : '\n'}whycheck: ${verdict(faults.length, waits, silent.length)} ${[`${change.touched.size} sentences`, ...code.counts, ...wait].join(', ')}\n`, exit: faults.length > 0 ? 1 : waits || silent.length > 0 ? 2 : 0 };
}
