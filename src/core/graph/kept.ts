import type { Cut } from '../checks/fates.ts';
import type { Story } from '../examples/story.ts';
import { flat } from '../text/words.ts';
import type { Graph, Source } from './sentence.ts';

export interface Said {
  who: string;
  matter: string;
  where: string;
  // What the person was shown, when the words answer something.
  answers?: string;
  words: string;
}

export interface Kept {
  graph: Graph;
  sources: ReadonlyMap<string, Source>;
  cuts: readonly Cut[];
  stories: readonly Story[];
  settings: { agreed: { source: string } | null };
}

export function nameOf(today: string, { who, matter }: Said): string {
  return `${today} ${who}, ${matter}`.replace(/[\\/:*?"<>|]/g, ' ');
}

function same({ sources }: Kept, { who, words }: Said): Source[] {
  return [...sources.values()].filter((one) => one.who === who && flat(one.words) === flat(words));
}

// The same words about the same matter, kept already.
export function keptWords(kept: Kept, said: Said, today: string): string | null {
  const wanted = nameOf(today, said);
  return same(kept, said).find(({ name }) => name === wanted || (name.startsWith(`${wanted} `) && /^\d+$/.test(name.slice(wanted.length + 1))))?.name ?? null;
}

// A short yes is said many times and means something else each time, so a yes may only stand on words of today that nothing else stands on.
export function keptYes(kept: Kept, said: Said, { today, names }: { today: string; names: readonly string[] }): string | null {
  const all = [...kept.graph.values()];
  const used = new Set([
    ...all.flatMap(({ quotes, agreed }) => [...quotes, ...(agreed === null ? [] : [agreed])].map(({ source }) => source)),
    ...kept.stories.flatMap(({ yes }) => (yes === null ? [] : [yes])), ...kept.cuts.filter(({ why }) => why === 'answer').map(({ source }) => source),
    ...(kept.settings.agreed === null ? [] : [kept.settings.agreed.source]),
  ]);
  const approved = all.filter(({ name }) => names.includes(name));
  const isTheirs = (name: string): boolean => approved.length > 0 && approved.every(({ quotes }) => quotes.some(({ source }) => source === name));
  const fits = ({ name, when }: Source): boolean => when === today && (isTheirs(name) || !used.has(name));
  return same(kept, said).find(fits)?.name ?? null;
}
