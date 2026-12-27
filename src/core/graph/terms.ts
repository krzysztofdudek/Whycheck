import { parse } from 'yaml';
import type { Fault } from '../report/fault.ts';
import { Stopped } from '../report/fault.ts';
import { flat } from '../text/words.ts';
import type { Graph } from './sentence.ts';

export interface Term {
  name: string;
  means: string;
  // Words that are not used for it.
  not: readonly string[];
  // The sentence that holds the rule behind it.
  see: string | null;
}

const KEYS = ['means', 'not', 'see'];
const MOST_WORDS = 20;
const MOST_TERMS = 40;
// Two words are the same when only the last letters of each differ, and enough stands before them.
const ENDING = 3;
const BEGINNING = 3;

function wrong(name: string, why: string): Stopped {
  return new Stopped({ kind: 'term', where: name, why, next: 'write means, and beside it only not, a list of words, and see, the name of a sentence' });
}

export function readTerms(text: string | null): Term[] {
  const read: unknown = parse(text ?? '') ?? {};
  if (typeof read !== 'object' || read === null || Array.isArray(read)) throw wrong('terms.yaml', 'it holds no words with their meanings');
  return Object.entries(read as Record<string, unknown>).map(([name, value]) => {
    if (typeof value !== 'object' || value === null || Object.keys(value).some((key) => !KEYS.includes(key))) throw wrong(name, 'it has other keys than means, not and see');
    const { means, not = [], see = null } = value as { means?: unknown; not?: unknown; see?: unknown };
    if (typeof means !== 'string' || !Array.isArray(not) || not.some((one) => typeof one !== 'string') || (see !== null && typeof see !== 'string')) throw wrong(name, 'one of its keys holds something else than it should');
    return { name, means: flat(means), not: not as string[], see };
  });
}

function wordsOf(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\d]+/gu) ?? [];
}

// How many letters two words share from their beginning, or 0 when they are not the same word.
function shared(one: string, other: string): number {
  const apart = [...one].findIndex((letter, index) => letter !== other[index]);
  const same = apart === -1 ? one.length : apart;
  const longer = Math.max(one.length, other.length);
  return one === other || (same >= BEGINNING && same > longer / 2 && longer - same <= ENDING) ? same : 0;
}

// Where the phrase stands among the words, whatever the endings.
function placesOf(phrase: readonly string[], words: readonly string[]): number[] {
  return words.map((_, at) => at).filter((at) => phrase.length > 0 && phrase.every((one, index) => shared(one, words[at + index] ?? '') > 0));
}

export function speaksOf(text: string, { name }: Term): boolean {
  return placesOf(wordsOf(name), wordsOf(text)).length > 0;
}

// A word under not that is a part of the name, such as "month" in "settlement month", is meant only where the name does not stand. One that looks like the name is meant where the text is nearer to it.
function saysOtherwise(text: string, { name, not }: Term): string | undefined {
  const [own, words] = [wordsOf(name), wordsOf(text)];
  const taken = new Set(placesOf(own, words).flatMap((at) => own.map((_, index) => at + index)));
  const apart = (phrase: readonly string[], at: number): number => phrase.reduce((sum, one, index) => sum + one.length + (words[at + index] ?? '').length - 2 * shared(one, words[at + index] ?? ''), 0);
  return not.find((other) => {
    const phrase = wordsOf(other);
    return placesOf(phrase, words).some((at) => (phrase.length === own.length ? apart(phrase, at) < apart(own, at) : phrase.length > own.length || !taken.has(at)));
  });
}

export function wrongTerms(terms: readonly Term[], graph: Graph): Fault[] {
  return terms.flatMap(({ name, means, see }) => {
    const fault = (why: string, next: string): Fault[] => [{ kind: 'term', where: name, why, next }];
    const length = means.split(' ').length;
    if (length > MOST_WORDS) return fault(`its meaning has ${length} words, and the most is ${MOST_WORDS}`, 'say only what the word means; a rule belongs in a sentence');
    if (/\d/.test(means)) return fault('its meaning holds a number, and a number is a decision', 'put the number into a sentence, and name that sentence under see');
    return see !== null && !graph.has(see) ? fault(`it points at "${see}", which is no sentence`, 'name a sentence of the graph') : [];
  });
}

// What is only worth a thought, since endings of words are guessed. touched are the names of the sentences of the change.
export function termNotes(terms: readonly Term[], graph: Graph, touched: ReadonlySet<string>): string[] {
  const all = [...graph.values()];
  const unused = terms.filter((term) => !all.some(({ text }) => speaksOf(text, term))).map(({ name }) => `term ${name}: no sentence uses it`);
  const others = all.filter(({ name }) => touched.has(name)).flatMap(({ name, text }) => terms.flatMap((term) => {
    const other = saysOtherwise(text, term);
    return other === undefined ? [] : [`${name}: it says "${other}"; is "${term.name}" meant?`];
  }));
  return [...(terms.length > MOST_TERMS ? [`terms.yaml: ${terms.length} words are many; keep those that somebody could take for something else`] : []), ...unused, ...others];
}
