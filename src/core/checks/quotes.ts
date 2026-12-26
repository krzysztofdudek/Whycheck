import type { Quote, Sentence, Source } from '../graph/sentence.ts';
import type { Fault } from '../report/fault.ts';
import { cut, flat } from '../text/words.ts';

export function wrongQuotes(sentences: readonly Sentence[], sources: ReadonlyMap<string, Source>): Fault[] {
  return sentences.flatMap(({ name, quotes, agreed }) => [...quotes, ...(agreed === null ? [] : [agreed])].flatMap((one) => wrongQuote(name, one, sources)));
}

// A quote begins and ends where words do.
function stands(quote: string, words: string): boolean {
  const inWord = (one: string | undefined, other: string | undefined): boolean => /[\p{L}\d]{2}/u.test(`${one ?? ' '}${other ?? ' '}`);
  for (let at = words.indexOf(quote); at !== -1; at = words.indexOf(quote, at + 1)) {
    if (!inWord(words[at - 1], quote[0]) && !inWord(quote.at(-1), words[at + quote.length])) return true;
  }
  return false;
}

function wrongQuote(where: string, { source, quote }: Quote, sources: ReadonlyMap<string, Source>): Fault[] {
  const found = sources.get(source);
  if (found === undefined) return [{ kind: 'quote', where, why: `there is no source "${source}"`, next: `keep the words in .whycheck/sources/${source}.md` }];
  if (stands(flat(quote), flat(found.words))) return [];
  return [{ kind: 'quote', where, why: `"${cut(flat(quote), 100)}" is not in "${source}"`, next: 'copy the words exactly as they stand there' }];
}
