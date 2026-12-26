import { parse } from 'yaml';
import type { Quote, Sentence, Source } from '../graph/sentence.ts';
import type { Fault } from '../report/fault.ts';
import { Stopped } from '../report/fault.ts';
import { cut, flat } from '../text/words.ts';

export interface Cut {
  source: string;
  quote: string;
  why: 'background' | 'wish' | Quote | null;
}

const LEAST_WORDS = 3;

export function readCuts(source: string, text: string): Cut[] {
  const read: unknown = parse(text) ?? [];
  if (!Array.isArray(read)) throw new Stopped({ kind: 'cuts', where: `${source}.yaml`, why: 'it is not a list', next: 'write each cut as { quote, why }' });
  return (read as { quote?: unknown; why?: unknown }[]).map((one) => {
    const why = one?.why;
    const known = why === 'background' || why === 'wish' || (typeof why === 'object' && why !== null && 'source' in why && 'quote' in why);
    return { source, quote: String(one?.quote ?? ''), why: known ? (why as Cut['why']) : null };
  });
}

export function wrongCuts(cuts: readonly Cut[], sources: ReadonlyMap<string, Source>): Fault[] {
  return cuts.flatMap(({ source, quote, why }) => {
    const where = `${source}: "${cut(flat(quote), 60)}"`;
    if (!flat(sources.get(source)?.words ?? '').includes(flat(quote)) || quote === '') return [{ kind: 'cut', where, why: 'these words are not in the source', next: 'copy the words exactly' }];
    if (why === null) return [{ kind: 'cut', where, why: 'it names no reason that counts', next: 'write background, wish, or the source that says it is not taken' }];
    if (typeof why === 'string' || flat(sources.get(why.source)?.words ?? '').includes(flat(why.quote))) return [];
    return [{ kind: 'cut', where, why: `the words that cut it are not in "${why.source}"`, next: 'copy the words exactly' }];
  });
}

export function unreadFragments(source: Source, sentences: readonly Sentence[], cuts: readonly Cut[]): Fault[] {
  const agreed = sentences.flatMap((one) => (one.agreed === null ? [] : [one.agreed]));
  const reasons = cuts.flatMap(({ why }) => (typeof why === 'object' && why !== null ? [why] : []));
  const taken = [...sentences.flatMap(({ quotes }) => quotes), ...agreed, ...reasons, ...cuts].filter((one) => one.source === source.name);
  const words = flat(source.words);
  const read = new Array<boolean>(words.length).fill(false);
  for (const quote of taken.map((one) => flat(one.quote)).filter((one) => one !== '')) {
    for (let at = words.indexOf(quote); at !== -1; at = words.indexOf(quote, at + 1)) read.fill(true, at, at + quote.length);
  }
  const left = words.split('').map((letter, index) => (read[index] === true ? '\n' : letter)).join('');
  return left.split(/\n+|(?<=[.!?])\s+/).map((one) => one.trim()).filter((one) => (one.match(/\p{L}{2,}/gu) ?? []).length >= LEAST_WORDS).map((one) => ({
    kind: 'unread',
    where: source.name,
    why: `nothing was done with "${cut(one, 140)}"`,
    next: 'quote it in a sentence, or cut it with a reason',
  }));
}
