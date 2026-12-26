import { LineCounter, isMap, isScalar, parseDocument } from 'yaml';
import { parsePlace } from '../places/place.ts';
import { Stopped } from '../report/fault.ts';
import { nearest } from '../text/words.ts';
import type { Graph, Quote, Sentence } from './sentence.ts';

const KEYS = ['text', 'from', 'chosen', 'agreed', 'asks', 'at'];

export interface GraphFile {
  area: string;
  text: string;
}

interface Written {
  area: string;
  name: string;
  line: number;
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
    const line = isScalar(key) && key.range ? lines.linePos(key.range[0]).line : 1;
    const name = isScalar(key) ? String(key.value) : '';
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

function sentence({ area, name, line, value }: Written): Sentence {
  const text = textIn(value, 'text');
  if (text === null) throw wrong(area, line, `"${name}" has no text`, 'write what was agreed');
  const from = Array.isArray(value.from) ? (value.from as unknown[]) : value.from === undefined ? [] : [value.from];
  const quotes: Quote[] = [];
  const parents: string[] = [];
  for (const one of from) {
    const quote = quoteOf(one);
    if (typeof one === 'string') parents.push(one);
    else if (quote !== null) quotes.push(quote);
    else throw wrong(area, line, `"${name}" follows from something that is neither a name nor a source with a quote`, 'write the name of a sentence, or { source, quote }');
  }
  const yes = quoteOf(value.agreed);
  if (value.agreed !== undefined && yes === null) throw wrong(area, line, `agreed of "${name}" has no source and quote`, 'use whycheck agree');
  const question = textIn(value.asks, 'text');
  const at = Array.isArray(value.at) ? (value.at as unknown[]) : value.at === undefined ? [] : [value.at];
  if (!at.every((one) => typeof one === 'string')) throw wrong(area, line, `at of "${name}" is no place`, 'write file#name, or a list of them');
  return {
    name, area, text, quotes, parents,
    chosen: textIn(value, 'chosen'),
    agreed: yes === null ? null : { ...yes, of: textIn(value.agreed, 'of') },
    asks: question === null ? null : { text: question, until: textIn(value.asks, 'until') },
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
