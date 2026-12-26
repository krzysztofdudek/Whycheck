import type { Quote, Sentence, Source } from '../graph/sentence.ts';
import type { Fault } from '../report/fault.ts';
import { cut, flat, placesOfQuote } from '../text/words.ts';

export function wrongQuotes(sentences: readonly Sentence[], sources: ReadonlyMap<string, Source>): Fault[] {
  return sentences.flatMap(({ name, quotes, agreed }) => [...quotes, ...(agreed === null ? [] : [agreed])].flatMap((one) => wrongQuote(name, one, sources)));
}

function wrongQuote(where: string, { source, quote }: Quote, sources: ReadonlyMap<string, Source>): Fault[] {
  const found = sources.get(source);
  if (found === undefined) return [{ kind: 'quote', where, why: `there is no source "${source}"`, next: `keep the words in .whycheck/sources/${source}.md` }];
  if (placesOfQuote(flat(quote), flat(found.words)).length > 0) return [];
  return [{ kind: 'quote', where, why: `"${cut(flat(quote), 100)}" is not in "${source}"`, next: 'copy the words exactly as they stand there' }];
}
