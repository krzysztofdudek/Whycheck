import { parse } from 'yaml';
import type { Graph, Quote, Sentence, Source } from '../graph/sentence.ts';
import type { Fault } from '../report/fault.ts';
import { Stopped } from '../report/fault.ts';
import { cut, flat, placesOfQuote } from '../text/words.ts';

// Words that wait for the answer to the question of a sentence.
export interface Waits {
  asks: string;
}

export interface Cut {
  source: string;
  quote: string;
  why: 'background' | 'wish' | 'answer' | Quote | Waits | null;
}

const LEAST_WORDS = 3;

export function readCuts(source: string, text: string): Cut[] {
  const read: unknown = parse(text) ?? [];
  if (!Array.isArray(read)) throw new Stopped({ kind: 'cuts', where: `${source}.yaml`, why: 'it is not a list', next: 'write each cut as { quote, why }' });
  return (read as { quote?: unknown; why?: unknown }[]).map((one) => {
    const why = one?.why;
    const known = why === 'background' || why === 'wish' || why === 'answer' || (typeof why === 'object' && why !== null && (('source' in why && 'quote' in why) || 'asks' in why));
    return { source, quote: String(one?.quote ?? ''), why: known ? (why as Cut['why']) : null };
  });
}

export function wrongCuts(cuts: readonly Cut[], sources: ReadonlyMap<string, Source>, graph: Graph): Fault[] {
  return cuts.flatMap(({ source, quote, why }) => {
    const where = `${source}: "${cut(flat(quote), 60)}"`;
    if (!flat(sources.get(source)?.words ?? '').includes(flat(quote)) || quote === '') return [{ kind: 'cut', where, why: 'these words are not in the source', next: 'copy the words exactly' }];
    if (why === null) return [{ kind: 'cut', where, why: 'it names no reason that counts', next: 'write background, wish, answer, the sentence whose question it waits for, or the source that says it is not taken' }];
    if (typeof why === 'string') return [];
    if ('asks' in why) return (graph.get(why.asks)?.asks ?? null) !== null ? [] : [{ kind: 'cut', where, why: `it waits for a question under "${why.asks}", and there is none`, next: 'decide what the words lead to now, or write the question under asks' }];
    if (why.source === source) return [{ kind: 'cut', where, why: 'a source cannot cut its own words', next: 'name another source that says it is not taken' }];
    if (flat(why.quote) !== '' && flat(sources.get(why.source)?.words ?? '').includes(flat(why.quote))) return [];
    return [{ kind: 'cut', where, why: `the words that cut it are not in "${why.source}"`, next: 'copy the words exactly' }];
  });
}

function wordsIn(text: string): number {
  return text.split(' ').filter((word) => /[\p{L}\d]/u.test(word)).length;
}

// What is left in one place, sentence by sentence. Sentences of a word or two go with the one before.
function pieces(left: string, least: number): string[] {
  const all: string[] = [];
  for (const one of left.trim().split(/(?<=[.!?])\s+(?=[^\p{Ll}])/u)) {
    const last = all.at(-1);
    if (last !== undefined && (wordsIn(one) < least || wordsIn(last) < least)) all[all.length - 1] = `${last} ${one}`;
    else all.push(one);
  }
  return all.filter((one) => wordsIn(one) >= least);
}

export function unreadFragments(source: Source, sentences: readonly Sentence[], cuts: readonly Cut[], least = LEAST_WORDS): Fault[] {
  const agreed = sentences.flatMap((one) => (one.agreed === null ? [] : [one.agreed]));
  const reasons = cuts.flatMap(({ why }) => (typeof why === 'object' && why !== null && 'source' in why ? [why] : []));
  const taken = [...sentences.flatMap(({ quotes }) => quotes), ...agreed, ...reasons, ...cuts].filter((one) => one.source === source.name);
  const words = flat(source.words);
  const read = new Array<boolean>(words.length).fill(false);
  for (const quote of taken.map((one) => flat(one.quote)).filter((one) => one !== '')) {
    // A word or two may stand in many places and mean something else in each, so they count for one place.
    const often = quote.split(' ').length >= LEAST_WORDS;
    for (const at of placesOfQuote(quote, words).slice(0, often ? undefined : 1)) read.fill(true, at, at + quote.length);
  }
  const left = words.split('').map((letter, index) => (read[index] === true ? '\n' : letter)).join('');
  return left.split(/\n+/).flatMap((one) => pieces(one, least)).map((one) => ({
    kind: 'unread',
    where: source.name,
    why: `nothing was done with "${cut(one, 140)}"`,
    next: 'quote it in a sentence, or cut it with a reason',
  }));
}

interface Said {
  graph: Graph;
  sources: ReadonlyMap<string, Source>;
  cuts: readonly Cut[];
}

// Words that a sentence or a cut answered for before the change, and that nothing answers for now. What was agreed cannot go without somebody saying so.
export function lostFragments(before: Said, now: Said): Fault[] {
  return [...before.sources.values()].filter(({ name }) => now.sources.has(name)).flatMap((source) => {
    const old = new Set(unreadFragments(source, [...before.graph.values()], before.cuts, 1).map(({ why }) => why));
    return unreadFragments(source, [...now.graph.values()], now.cuts, 1).filter(({ why }) => !old.has(why)).map((one) => ({ ...one, kind: 'lost', next: 'bring its sentence back, or cut it with the newer words that take it back' }));
  });
}
