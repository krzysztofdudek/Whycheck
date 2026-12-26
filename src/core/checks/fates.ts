import { parse } from 'yaml';
import type { Quote, Sentence, Source } from '../graph/sentence.ts';
import type { Fault } from '../report/fault.ts';
import { Stopped } from '../report/fault.ts';
import { cut, flat } from '../text/words.ts';

export interface Cut {
  source: string;
  quote: string;
  why: 'background' | 'wish' | 'answer' | Quote | null;
}

const LEAST_WORDS = 3;

export function readCuts(source: string, text: string): Cut[] {
  const read: unknown = parse(text) ?? [];
  if (!Array.isArray(read)) throw new Stopped({ kind: 'cuts', where: `${source}.yaml`, why: 'it is not a list', next: 'write each cut as { quote, why }' });
  return (read as { quote?: unknown; why?: unknown }[]).map((one) => {
    const why = one?.why;
    const known = why === 'background' || why === 'wish' || why === 'answer' || (typeof why === 'object' && why !== null && 'source' in why && 'quote' in why);
    return { source, quote: String(one?.quote ?? ''), why: known ? (why as Cut['why']) : null };
  });
}

export function wrongCuts(cuts: readonly Cut[], sources: ReadonlyMap<string, Source>): Fault[] {
  return cuts.flatMap(({ source, quote, why }) => {
    const where = `${source}: "${cut(flat(quote), 60)}"`;
    if (!flat(sources.get(source)?.words ?? '').includes(flat(quote)) || quote === '') return [{ kind: 'cut', where, why: 'these words are not in the source', next: 'copy the words exactly' }];
    if (why === null) return [{ kind: 'cut', where, why: 'it names no reason that counts', next: 'write background, wish, answer, or the source that says it is not taken' }];
    if (typeof why === 'string') return [];
    if (why.source === source) return [{ kind: 'cut', where, why: 'a source cannot cut its own words', next: 'name another source that says it is not taken' }];
    if (flat(why.quote) !== '' && flat(sources.get(why.source)?.words ?? '').includes(flat(why.quote))) return [];
    return [{ kind: 'cut', where, why: `the words that cut it are not in "${why.source}"`, next: 'copy the words exactly' }];
  });
}

function wordsIn(text: string): number {
  return text.split(' ').filter((word) => /[\p{L}\d]/u.test(word)).length;
}

// What is left in one place, sentence by sentence. Sentences of a word or two go with the one before.
function pieces(left: string): string[] {
  const all: string[] = [];
  for (const one of left.trim().split(/(?<=[.!?])\s+(?=[^\p{Ll}])/u)) {
    const last = all.at(-1);
    if (last !== undefined && (wordsIn(one) < LEAST_WORDS || wordsIn(last) < LEAST_WORDS)) all[all.length - 1] = `${last} ${one}`;
    else all.push(one);
  }
  return all.filter((one) => wordsIn(one) >= LEAST_WORDS);
}

export function unreadFragments(source: Source, sentences: readonly Sentence[], cuts: readonly Cut[]): Fault[] {
  const agreed = sentences.flatMap((one) => (one.agreed === null ? [] : [one.agreed]));
  const reasons = cuts.flatMap(({ why }) => (typeof why === 'object' && why !== null ? [why] : []));
  const taken = [...sentences.flatMap(({ quotes }) => quotes), ...agreed, ...reasons, ...cuts].filter((one) => one.source === source.name);
  const words = flat(source.words);
  const read = new Array<boolean>(words.length).fill(false);
  for (const quote of taken.map((one) => flat(one.quote)).filter((one) => one !== '')) {
    // A word or two may stand in many places and mean something else in each, so they count for one place.
    const often = quote.split(' ').length >= LEAST_WORDS;
    for (let at = words.indexOf(quote); at !== -1; at = often ? words.indexOf(quote, at + 1) : -1) read.fill(true, at, at + quote.length);
  }
  const left = words.split('').map((letter, index) => (read[index] === true ? '\n' : letter)).join('');
  return left.split(/\n+/).flatMap(pieces).map((one) => ({
    kind: 'unread',
    where: source.name,
    why: `nothing was done with "${cut(one, 140)}"`,
    next: 'quote it in a sentence, or cut it with a reason',
  }));
}
