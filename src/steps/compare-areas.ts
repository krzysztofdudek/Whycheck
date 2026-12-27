import { brokenExamples } from '../core/checks/examples.ts';
import { isThere } from '../core/checks/places.ts';
import { differences, unaskedDifferences } from '../core/checks/unasked.ts';
import type { Call, Example, Result } from '../core/examples/example.ts';
import { callKey, callText, examplesText, resultText } from '../core/examples/example.ts';
import type { Story } from '../core/examples/story.ts';
import { storiesText } from '../core/examples/story.ts';
import { variations } from '../core/examples/vary.ts';
import type { Area } from '../core/graph/areas.ts';
import { changedArea, placeIn } from '../core/graph/areas.ts';
import { placeText } from '../core/places/place.ts';
import type { Fault } from '../core/report/fault.ts';
import { cut } from '../core/text/words.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { isJudged, verdictLine } from '../core/verdicts/verdicts.ts';
import type { Outside } from '../ports/outside.ts';
import { buildResults } from './builds.ts';
import type { Change } from './find-change.ts';
import { callsAtLimits } from './read-together.ts';

export interface Compared {
  faults: Fault[];
  passed: string[];
  silent: string[];
  notes: string[];
  calls: number;
}

type Known = Call & { area: string; of: string };

const NONE: Compared = { faults: [], passed: [], silent: [], notes: [], calls: 0 };

function text(result: Result | null | undefined): string {
  return result === null || result === undefined ? 'nothing' : resultText(result);
}

function shown(result: Result | null | undefined): string {
  return cut(text(result), 200);
}

// The calls of an area by the places its functions have now, wherever they stood when the calls were made.
function placed(area: Area, calls: readonly Known[]): Known[] {
  const all = calls.flatMap((one) => {
    const at = one.at.name === null ? null : placeIn(area, one.at.name);
    return at === null ? [] : [{ ...one, at }];
  });
  return [...new Map(all.map((one) => [callKey(one), one])).values()];
}

// A call passes when at least half of the independent versions give what the code gives.
function against(builds: readonly (readonly (Result | null)[])[], now: readonly (Result | null)[], index: number): boolean {
  const same = builds.filter((one) => one[index] !== null && now[index] !== null && text(one[index]) === text(now[index])).length;
  return same * 2 < builds.length;
}

function apart(area: Area, calls: readonly Call[], { now, builds }: { now: readonly (Result | null)[]; builds: readonly (readonly (Result | null)[])[] }): Fault[] {
  const wrong = calls.map((call, index) => ({ call, index })).filter(({ index }) => against(builds, now, index));
  const every = Math.max(1, Math.ceil(wrong.length / 5));
  const who = builds.length === 1 ? 'a version written from the sentences alone gives' : `${builds.length} versions written from the sentences alone give`;
  return wrong.filter((_, index) => index % every === 0).map(({ call, index }) => ({
    kind: 'apart', where: area.name,
    why: `${callText(call)} gives ${shown(now[index])}, and ${who} ${builds.map((one) => shown(one[index])).join(' and ')} (${wrong.length} of ${calls.length} calls)`,
    next: `find the sentence that decides it. The code breaks it: mend ${placeText(call.at)}. It can be read in two ways: make it exact, with a yes. It is clear and the version is wrong: whycheck again ${area.name}`,
  }));
}

function storyFaults(stories: readonly Story[], results: readonly (Result | null)[]): Fault[] {
  return stories.flatMap((one, index) => (text(results[index]) === text(one.result) ? [] : [{ kind: 'story', where: one.of, why: `somebody accepted "${cut(one.story, 200)}", and now ${callText(one)} gives ${shown(results[index])}`, next: `mend ${placeText(one.at)}; if the person wants it so now, whycheck stories ${one.area} and ask again` }]));
}

// The sentences of the area are as they were: every example holds, and nothing gives another result than before, unless the sentences say so.
async function unchanged(outside: Outside, { copy, before, now, codeBefore }: Change, area: Area, own: readonly Example[]): Promise<Compared> {
  const run = (folder: string, calls: readonly Call[]): Promise<(Result | null)[]> => outside.product.run(folder, calls, now.settings);
  const known = placed(area, own) as Example[];
  const broken = brokenExamples((await run('', known)).map((result, index) => ({ example: known[index] as Example, result })));
  const stories = now.stories.filter((one) => one.area === area.name && one.yes !== null);
  const told = storyFaults(stories, await run('', stories));
  const old = before.areas.find(({ name }) => name === area.name);
  const calls = [...known, ...variations(known).map((one) => ({ ...one, area: area.name, of: area.name }))].filter(({ at }) => isThere({ file: at.file, name: at.name }, codeBefore));
  if (copy === null || old === undefined || broken.length > 0) return { ...NONE, faults: [...broken, ...told], calls: known.length };
  const [was, is] = await Promise.all([run(copy, calls), run('', calls)]);
  const found = differences(calls.map((one) => ({ ...one, graph: area.hash, result: { gives: null } })), was, is);
  if (found.length === 0) return { ...NONE, faults: told, calls: Math.max(known.length, calls.length) };
  const builds = await buildResults(outside, area, found.map(({ example }) => example));
  if (builds === null) return { ...NONE, silent: [area.name], calls: calls.length };
  // A change that brings the code to what the sentences say mends it, and was asked for.
  const strange = found.filter(({ now: fresh }, index) => !builds.every((one) => text(one[index]) === text(fresh)));
  return { ...NONE, faults: [...told, ...unaskedDifferences(strange)], calls: calls.length };
}

// The sentences of the area changed: the code has to give what an independent version gives, and that becomes the examples.
async function changed(outside: Outside, change: Change, verdicts: Verdicts, { area, own, limits }: { area: Area; own: readonly Known[]; limits: readonly Known[] }): Promise<Compared> {
  const { now } = change;
  // A call that does not run at all is no call of the product.
  const wanted = placed(area, [...limits, ...own]);
  const tried = await outside.product.run('', wanted, now.settings);
  const known = wanted.filter((_, index) => tried[index] !== null);
  const calls = [...known, ...variations(known)];
  const results = await outside.product.run('', calls, now.settings);
  const line = verdictLine('built', JSON.stringify([area.hash, calls.map((call, index) => `${callKey(call)} ${text(results[index])}`)]));
  const none = wanted.length === 0 ? [{ kind: 'no example', where: area.name, why: 'no call of its functions is known', next: 'name them in the contract as they are named in the code' }] : [];
  if (known.length === 0 && wanted.length > 0) return { ...NONE, faults: [{ kind: 'broken', where: area.name, why: 'none of its functions could be run', next: `whycheck explain ${area.own[0]?.name ?? ''}, and see that the place can be called as the contract says` }] };
  const judged = isJudged(verdicts, line);
  const builds = judged || none.length > 0 ? [] : await buildResults(outside, area, calls);
  if (builds === null) return { ...NONE, silent: [area.name], calls: calls.length };
  const faults = [...none, ...(judged ? [] : apart(area, calls, { now: results, builds }))];
  if (faults.length > 0) return { ...NONE, faults, calls: calls.length };
  const made = known.flatMap((one, index): Example[] => (results[index] ? [{ ...one, graph: area.hash, result: results[index] }] : []));
  const [path, fresh] = [`.whycheck/examples/${area.name}.jsonl`, examplesText(made)];
  if (outside.files.read(path) !== fresh) outside.files.write(path, fresh);
  const told = await stories(outside, change, area);
  return { ...NONE, faults: told.faults, passed: [line], calls: calls.length, notes: told.notes };
}

// An accepted story that ends otherwise by now goes when its own sentence was changed knowingly. For any other a person has to say so.
async function stories({ files, product }: Outside, { before, now }: Change, area: Area): Promise<{ notes: string[]; faults: Fault[] }> {
  const own = now.stories.filter((one) => one.area === area.name);
  const ends = await product.run('', own, now.settings);
  const isOther = own.map((one, index) => one.yes !== null && text(ends[index]) !== text(one.result));
  const isKnown = ({ of }: Story): boolean => before.graph.get(of)?.text !== now.graph.get(of)?.text;
  const gone = own.filter((one, index) => isOther[index] === true && isKnown(one));
  const broken = own.map((one, index) => ({ one, end: ends[index] ?? null })).filter(({ one }, index) => isOther[index] === true && !isKnown(one));
  if (gone.length > 0) files.write(`.whycheck/stories/${area.name}.jsonl`, storiesText(own.filter((one) => !gone.includes(one))));
  return {
    faults: storyFaults(broken.map(({ one }) => one), broken.map(({ end }) => end)),
    notes: gone.map(({ of, story }) => `${of}: this story ends otherwise now and was taken out, so tell the person: ${story}`),
  };
}

// Every area with a contract is run, whatever file was changed: a price may lie in a file that nobody thinks of as code.
export async function compareAreas(outside: Outside, change: Change, verdicts: Verdicts): Promise<Compared> {
  const { before, now, codeNow, full } = change;
  const [ready, rest] = [true, false].map((built) => now.areas.filter((area) => area.own.flatMap(({ at }) => at).every((place) => isThere(place, codeNow)) === built)) as [Area[], Area[]];
  const isNew = (area: Area): boolean => changedArea(area, before.areas) || (full && !now.examples.some((one) => one.area === area.name));
  // Examples that were made for these sentences hold the calls already.
  const made = (area: Area): boolean => now.examples.some((one) => one.area === area.name && one.graph === area.hash);
  const limits = ready.some((area) => isNew(area) && !made(area)) ? await callsAtLimits(outside, change) : [];
  const all = await Promise.all(ready.map((area) => {
    const own = now.examples.filter((one) => one.area === area.name);
    return isNew(area) ? changed(outside, change, verdicts, { area, own, limits: limits.filter((one) => one.area === area.name) }) : unchanged(outside, change, area, own);
  }));
  return {
    faults: all.flatMap(({ faults }) => faults), passed: all.flatMap(({ passed }) => passed), silent: all.flatMap(({ silent }) => silent),
    notes: [...all.flatMap(({ notes }) => notes), ...rest.map(({ name }) => `${name}: a function of it is not built yet, so nothing of it was run`)],
    calls: all.reduce((sum, { calls }) => sum + calls, 0),
  };
}
