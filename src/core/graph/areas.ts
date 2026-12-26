import type { Place } from '../places/place.ts';
import { shortHash } from '../text/hash.ts';
import type { Graph, Sentence } from './sentence.ts';
import { above } from './touched.ts';

export interface Area {
  name: string;
  contract: string;
  own: readonly Sentence[];
  above: readonly Sentence[];
  hash: string;
}

// The areas whose places can be called. What the independent builds see is exactly this.
export function areasOf(graph: Graph, contracts: ReadonlyMap<string, string>): Area[] {
  return [...contracts].flatMap(([name, contract]) => {
    const own = [...graph.values()].filter(({ area }) => area === name);
    if (own.length === 0) return [];
    const higher = new Set(own.flatMap((one) => [...above(one.name, graph)]));
    const others = [...graph.values()].filter((one) => higher.has(one.name) && one.area !== name);
    const seen = [contract, ...[...own, ...others].map(({ text }) => text)].join('\n');
    return [{ name, contract, own, above: others, hash: shortHash(seen) }];
  });
}

// The place of a function that the contract names.
export function placeIn(area: Area, name: string): Place | null {
  return area.own.flatMap(({ at }) => at).find((place) => place.name === name) ?? null;
}
