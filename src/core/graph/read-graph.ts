import { LineCounter, isMap, isScalar, parseDocument } from 'yaml';
import { parsePlace } from '../places/place.ts';
import { Stopped } from '../report/fault.ts';
import { nearest } from '../text/words.ts';
import type { Question } from './question.ts';
import { readQuestion } from './question.ts';
import type { Graph, Quote, Sentence } from './sentence.ts';

const KEYS = ['text', 'from', 'chosen', 'agreed', 'asks', 'at', 'during'];

export interface GraphFile {
  area: string;
  text: string;
}

interface Written {
  area: string;
  name: string;
  line: number | undefined;
  value: Record<string, unknown>;
}

function wrong(area: string, line: number | undefined, why: string, next: string): Stopped {
  return new Stopped({ kind: 'graph', where: `${area}.yaml`, why: `${line === undefined ? '' : `line ${line}: `}${why}`, next });
}

function written({ area, text }: GraphFile): Written[] {
  const lines = new LineCounter();
  const document = parseDocument(text, { lineCounter: lines });
  const error = document.errors[0];
  if (error !== undefined) throw wrong(area, error.linePos?.[0].line, error.message.split('\n')[0] ?? 'it is not YAML', 'correct the YAML');
  if (document.contents === null) return [];
  if (!isMap(document.contents)) throw wrong(area, 1, 'it holds no sentences', 'write each sentence as a name with its keys');
  return document.contents.items.map((pair) => {
    const key = pair.key;
    const line = isScalar(key) && key.range ? lines.linePos(key.range[0]).line : undefined;
    if (!isScalar(key)) throw wrong(area, line, 'the name of a sentence is no plain text', 'write a name');
    const name = String(key.value);
    if (!isMap(pair.value)) throw wrong(area, line, `"${name}" has no keys`, 'write at least text and from');
    for (const inner of pair.value.items) {
      const word = isScalar(inner.key) ? String(inner.key.value) : '';
      if (KEYS.includes(word)) continue;
      const at = isScalar(inner.key) && inner.key.range ? lines.linePos(inner.key.range[0]).line : line;
      throw wrong(area, at, `"${word}" is not a key of a sentence (did you mean "${nearest(word, KEYS, 1)[0]}"?)`, 'correct the key');
    }
    return { area, name, line, value: pair.value.toJS(document) as Record<string, unknown> };
  });
}

function textIn(value: unknown, key: string): string | null {
  const found = typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined;
  return typeof found === 'string' && found.trim() !== '' ? found : null;
}

function quoteOf(value: unknown): Quote | null {
  const [source, quote] = [textIn(value, 'source'), textIn(value, 'quote')];
  return source === null || quote === null ? null : { source, quote };
}

// The period is part of what was agreed, so it stands in the text that everybody reads.
function periodOf(during: unknown): string | null {
  if (during === undefined) return '';
  const all = typeof during === 'object' && during !== null ? Object.entries(during as Record<string, unknown>) : [];
  if (all.length === 0 || all.some(([key, value]) => !['since', 'until'].includes(key) || !['string', 'number'].includes(typeof value))) return null;
  const [since = null, until = null] = ['since', 'until'].map((key) => all.find(([one]) => one === key)?.[1]);
  return ` (holds${since === null ? '' : ` from ${since}`}${until === null ? '' : ` to ${until}`})`;
}

function chosenOf({ area, name, line, value }: Written): string | null {
  const chosen = textIn(value, 'chosen');
  if (value.chosen !== undefined && chosen === null) throw wrong(area, line, `chosen of "${name}" is no text`, 'write it as one text, in quotes when it holds a colon');
  return chosen;
}

function asksOf({ area, name, line, value }: Written): Question | null {
  if (value.asks === undefined || value.asks === null) return null;
  const read = readQuestion(value.asks);
  if ('problem' in read) throw wrong(area, line, `asks of "${name}": ${read.problem}`, read.next);
  return read.question;
}

function sentence(one: Written): Sentence {
  const { area, name, line, value } = one;
  const text = textIn(value, 'text');
  if (text === null) throw wrong(area, line, `"${name}" has no text`, 'write what was agreed');
  const from = Array.isArray(value.from) ? (value.from as unknown[]) : value.from === undefined ? [] : [value.from];
  const quotes: Quote[] = [];
  const parents: string[] = [];
  for (const ground of from) {
    const quote = quoteOf(ground);
    if (typeof ground === 'string') parents.push(ground);
    else if (quote !== null) quotes.push(quote);
    else throw wrong(area, line, `"${name}" follows from something that is neither a name nor a source with a quote`, 'write the name of a sentence, or { source, quote }');
  }
  const yes = quoteOf(value.agreed);
  if (value.agreed !== undefined && yes === null) throw wrong(area, line, `agreed of "${name}" has no source and quote`, 'use whycheck agree');
  const period = periodOf(value.during);
  if (period === null) throw wrong(area, line, `during of "${name}" is not since, until or both, each with a day`, 'write during: { since: 2027-01-01, until: 2027-03-31 }');
  const at = Array.isArray(value.at) ? (value.at as unknown[]) : value.at === undefined ? [] : [value.at];
  if (!at.every((one) => typeof one === 'string')) throw wrong(area, line, `at of "${name}" is no place`, 'write file#name, or a list of them');
  return {
    name, area, text: `${text}${period}`, quotes, parents,
    chosen: chosenOf(one),
    agreed: yes === null ? null : { ...yes, of: textIn(value.agreed, 'of') },
    asks: asksOf(one),
    at: at.map(parsePlace),
  };
}

export function readGraph(files: readonly GraphFile[]): Graph {
  const graph = new Map<string, Sentence>();
  for (const one of files.flatMap(written)) {
    const before = graph.get(one.name);
    if (before !== undefined) throw wrong(one.area, one.line, `"${one.name}" is already a sentence of ${before.area}.yaml`, 'give one of them another name');
    graph.set(one.name, sentence(one));
  }
  return graph;
}
