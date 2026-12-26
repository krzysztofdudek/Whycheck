import type { Area } from '../graph/areas.ts';
import type { Graph, Source } from '../graph/sentence.ts';
import { fence } from './fence.ts';

export function saidBy(graph: Graph, name: string, sources: ReadonlyMap<string, Source>): string {
  const sentence = graph.get(name);
  const quote = sentence?.quotes.at(-1) ?? sentence?.agreed;
  const source = quote ? sources.get(quote.source) : undefined;
  return source === undefined ? '' : `${source.who}, ${source.when}`;
}

export function graphText(graph: Graph, sources: ReadonlyMap<string, Source>): string {
  return [...graph.values()].map(({ name, text }) => {
    const by = saidBy(graph, name, sources);
    return `[${name}] ${text}${by === '' ? '' : ` (${by})`}`;
  }).join('\n');
}

export function areaText({ own, above, contract }: Area): string {
  const list = (all: Area['own']): string => all.map(({ name, text }) => `[${name}] ${text}`).join('\n');
  return `CONTRACT, how the functions are called:\n${fence(contract)}\n\nSENTENCES, each holds and nothing beyond them does:\n${list(own)}${above.length === 0 ? '' : `\n\nWhat they follow from:\n${list(above)}`}`;
}
