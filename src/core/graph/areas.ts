import type { Place } from '../places/place.ts';
import { shortHash } from '../text/hash.ts';
import type { Graph, Sentence } from './sentence.ts';
import type { Term } from './terms.ts';
import { speaksOf } from './terms.ts';
import { above } from './touched.ts';

export interface Area {
  name: string;
  contract: string;
  own: readonly Sentence[];
  above: readonly Sentence[];
  // What the words in its sentences mean.
  terms: readonly Term[];
  hash: string;
}

// The areas whose places can be called. What the independent builds see is exactly this.
export function areasOf(graph: Graph, contracts: ReadonlyMap<string, string>, all: readonly Term[] = []): Area[] {
  return [...contracts].flatMap(([name, contract]) => {
    const own = [...graph.values()].filter(({ area }) => area === name);
    if (own.length === 0) return [];
    const higher = new Set(own.flatMap((one) => [...above(one.name, graph)]));
    const others = [...graph.values()].filter((one) => higher.has(one.name) && one.area !== name);
    const terms = all.filter((term) => [...own, ...others].some(({ text }) => speaksOf(text, term)));
    const seen = [contract, ...[...own, ...others].map(({ text }) => text), ...terms.map((term) => `${term.name}: ${term.means}`)].join('\n');
    return [{ name, contract, own, above: others, terms, hash: shortHash(seen) }];
  });
}

// The place of a function that the contract names.
export function placeIn(area: Area, name: string): Place | null {
  return area.own.flatMap(({ at }) => at).find((place) => place.name === name) ?? null;
}

// Is an area new, or do its sentences, the meaning of its words or its contract say something else than before?
export function changedArea({ name, hash }: Area, before: readonly Area[]): boolean {
  return before.find((one) => one.name === name)?.hash !== hash;
}
