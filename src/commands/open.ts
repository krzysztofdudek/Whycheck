import { hasConsent } from '../core/checks/consent.ts';
import { unreadFragments } from '../core/checks/fates.ts';
import type { Code } from '../core/checks/places.ts';
import { isThere, unaskedNames } from '../core/checks/places.ts';
import type { Sentence } from '../core/graph/sentence.ts';
import type { Answer } from '../core/report/fault.ts';
import { columns } from '../core/report/fault.ts';
import { counted, cut, flat } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import type { World } from '../steps/open-world.ts';
import { TOP, openWorld } from '../steps/open-world.ts';
import { readCode } from '../steps/read-code.ts';

const MOST = 20;

function part(title: string, rows: readonly (readonly string[])[]): string {
  if (rows.length === 0) return '';
  const more = rows.length > MOST ? `\n  and ${rows.length - MOST} more` : '';
  return `${title}\n${columns(rows.slice(0, MOST))}${more}\n`;
}

function counts({ graph, stories }: World, code: Code): string {
  const below = new Set([...graph.values()].flatMap(({ parents }) => parents));
  const areas = Map.groupBy([...graph.values()], ({ area }) => area);
  const waits = (one: Sentence): boolean => one.asks !== null || !hasConsent(one) || (one.at.length === 0 && !below.has(one.name)) || one.at.some((place) => !isThere(place, code)) || stories.some(({ of, yes }) => yes === null && of === one.name);
  return part('areas', [...areas].sort(([, a], [, b]) => b.filter(waits).length - a.filter(waits).length).map(([name, own]) => [name, counted(own.length, 'sentence'), own.some(waits) ? counted(own.filter(waits).length, 'needs work', 'need work') : 'settled']));
}

// What waits, in the whole graph or in one area.
export async function open(outside: Outside, area: string | null): Promise<Answer> {
  const world = openWorld(outside.files, TOP);
  const { graph, sources, cuts, settings, stories } = world;
  const code = await readCode(outside, await outside.git.tracked(), '', settings);
  const own = [...graph.values()].filter((one) => area === null || one.area === area);
  const below = new Set([...graph.values()].flatMap(({ parents }) => parents));
  const parts = [
    part('questions', own.flatMap(({ name, asks }) => (asks === null ? [] : [[name, `${flat(asks.text)}${asks.until === null ? '' : ` Until then: ${flat(asks.until)}`}`]]))),
    part('chosen without a yes', own.filter((one) => !hasConsent(one)).map(({ name, chosen, text }) => [name, `${flat(chosen ?? '')} ${cut(flat(text), 160)}`])),
    part('stories without a yes', stories.filter((one) => one.yes === null && (area === null || one.area === area)).map(({ of, story }) => [of, story])),
    part('no place', own.filter(({ at, name }) => at.length === 0 && !below.has(name)).map(({ name, text }) => [name, cut(flat(text), 120)])),
    part('to be built', own.filter(({ at }) => at.some((place) => !isThere(place, code))).map(({ name, text }) => [name, cut(flat(text), 120)])),
  ];
  const wide = area !== null ? [] : [
    part('wishes', cuts.filter(({ why }) => why === 'wish').map(({ source, quote }) => [sources.get(source)?.who ?? source, flat(quote)])),
    part('unread', [...sources.values()].flatMap((source) => unreadFragments(source, [...graph.values()], cuts)).map(({ where, why }) => [where, why])),
    part('code without a sentence', unaskedNames(graph, code.names).map(({ where }) => [where])),
    counts(world, code),
  ];
  const text = [...parts, ...wide].join('');
  return { text: text === '' ? 'whycheck: nothing waits\n' : text, exit: 0 };
}
