import type { Graph, Sentence } from '../graph/sentence.ts';
import { above } from '../graph/touched.ts';
import { placeText } from '../places/place.ts';
import type { FileNames } from '../places/names.ts';
import { reachedFrom, usesBetween } from '../places/reached.ts';
import type { Fault } from '../report/fault.ts';

export interface Code {
  names: readonly FileNames[];
  // Every file of the product, also those whose language no reader knows.
  files: ReadonlySet<string>;
}

export function isThere({ file, name }: Sentence['at'][number], { names, files }: Code): boolean {
  const read = names.find(({ path }) => path === file);
  if (name === null || read === undefined) return files.has(file);
  return read.names.some((one) => one.name === name);
}

export function missingPlaces(graph: Graph, before: Code, now: Code): { gone: Fault[]; toBuild: string[] } {
  const missing = [...graph.values()].flatMap((one) => one.at.filter((place) => !isThere(place, now)).map((place) => ({ name: one.name, place })));
  const gone = missing.filter(({ place }) => isThere(place, before));
  return {
    gone: gone.map(({ name, place }) => ({ kind: 'gone', where: name, why: `${placeText(place)} was there and is gone`, next: 'bring it back, or write its new place under at' })),
    toBuild: [...new Set(missing.filter((one) => !gone.includes(one)).map(({ name }) => name))],
  };
}

export function placesOf(graph: Graph, names: readonly FileNames[]): string[] {
  return [...graph.values()].flatMap(({ at }) => at).flatMap((place) => {
    if (place.name !== null) return [placeText(place)];
    return (names.find(({ path }) => path === place.file)?.names ?? []).map(({ name }) => `${place.file}#${name}`);
  });
}

export function unaskedNames(graph: Graph, names: readonly FileNames[]): Fault[] {
  const reached = reachedFrom(placesOf(graph, names), usesBetween(names));
  return names.flatMap((file) => file.names.map(({ name }) => `${file.path}#${name}`)).filter((place) => !reached.has(place)).map((where) => ({
    kind: 'unasked',
    where,
    why: 'no sentence leads here, and nothing that has one uses it',
    next: 'write the sentence with its source, or take the code out',
  }));
}

// The sentences that a file serves: those with a place in it, those whose places use it or are used by it, and those that all of these follow from.
export function sentencesBehind(path: string, graph: Graph, names: readonly FileNames[]): Sentence[] {
  const uses = usesBetween(names);
  const own = (names.find((file) => file.path === path)?.names ?? []).map(({ name }) => `${path}#${name}`);
  const below = reachedFrom(own, uses);
  const near = [...graph.values()].filter((one) => {
    const starts = placesOf(new Map([[one.name, one]]), names);
    return one.at.some(({ file }) => file === path) || starts.some((place) => below.has(place)) || [...reachedFrom(starts, uses)].some((place) => place.startsWith(`${path}#`));
  });
  const all = new Set(near.flatMap(({ name }) => [name, ...above(name, graph)]));
  return [...graph.values()].filter(({ name }) => all.has(name));
}
