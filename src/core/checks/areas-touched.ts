import type { Area } from '../graph/areas.ts';
import { reachedFrom, usesBetween } from '../places/reached.ts';
import type { Code } from './places.ts';
import { placesOf } from './places.ts';

export interface Touching {
  touched: ReadonlySet<string>;
  files: ReadonlySet<string>;
  code: Code;
}

// The areas with a touched sentence, another hash than at the base, or a place that uses a changed file.
export function areasTouched(areas: readonly Area[], before: readonly Area[], { touched, files, code: { names } }: Touching): Area[] {
  const uses = usesBetween(names);
  return areas.filter((area) => {
    if (area.own.some(({ name }) => touched.has(name)) || changedArea(area, before)) return true;
    const starts = placesOf(new Map(area.own.map((one) => [one.name, one])), names);
    return [...reachedFrom(starts, uses)].some((place) => files.has(place.slice(0, place.indexOf('#'))));
  });
}

export function changedArea({ name, hash }: Area, before: readonly Area[]): boolean {
  return before.find((one) => one.name === name)?.hash !== hash;
}
