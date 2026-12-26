import type { Place } from '../places/place.ts';

export interface Quote {
  source: string;
  quote: string;
}

export interface Sentence {
  name: string;
  area: string;
  text: string;
  quotes: readonly Quote[];
  parents: readonly string[];
  chosen: string | null;
  agreed: (Quote & { of: string | null }) | null;
  asks: { text: string; until: string | null } | null;
  at: readonly Place[];
}

export type Graph = ReadonlyMap<string, Sentence>;

export interface Source {
  name: string;
  who: string;
  when: string;
  where: string;
  words: string;
}
