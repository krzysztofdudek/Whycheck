import { flat } from '../text/words.ts';
import type { Source } from './sentence.ts';

export interface Said {
  who: string;
  matter: string;
  where: string;
  // What the person was shown, when the words answer something.
  answers?: string;
  words: string;
}

export interface Kept {
  sources: ReadonlyMap<string, Source>;
}

export function nameOf(today: string, { who, matter }: Said): string {
  return `${today} ${who}, ${matter}`.replace(/[\\/:*?"<>|]/g, ' ');
}

// The last source of today about this matter, with its number. The first has none.
function lastOf(sources: Kept['sources'], wanted: string): { source: Source; number: number } | null {
  const numbered = [...sources.values()].flatMap((source) => {
    if (source.name === wanted) return [{ source, number: 1 }];
    const rest = source.name.startsWith(`${wanted} `) ? source.name.slice(wanted.length + 1) : '';
    return /^\d+$/.test(rest) ? [{ source, number: Number(rest) }] : [];
  });
  return numbered.sort((a, b) => b.number - a.number)[0] ?? null;
}

// Words are kept already only when nothing else was said about their matter since, so that the last source holds the last word.
export function keptAlready(sources: Kept['sources'], said: Said, today: string): string | null {
  const last = lastOf(sources, nameOf(today, said))?.source;
  if (last === undefined || flat(last.words) !== flat(said.words)) return null;
  return flat(last.answers ?? '') === flat(said.answers ?? '') ? last.name : null;
}

export function nameAfter(sources: Kept['sources'], said: Said, today: string): string {
  const wanted = nameOf(today, said);
  const last = lastOf(sources, wanted);
  return last === null ? wanted : `${wanted} ${last.number + 1}`;
}
