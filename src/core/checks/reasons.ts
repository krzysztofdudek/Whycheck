import type { Graph, Sentence } from '../graph/sentence.ts';
import { above } from '../graph/touched.ts';
import type { Fault } from '../report/fault.ts';

export function withoutReason(sentences: readonly Sentence[], graph: Graph): Fault[] {
  return sentences.flatMap(({ name, quotes, parents }) => {
    const missing = parents.find((parent) => !graph.has(parent));
    if (missing !== undefined) return [{ kind: 'reason', where: name, why: `it follows from "${missing}", which is no sentence`, next: 'name a sentence of the graph' }];
    const higher = above(name, graph);
    if (higher.has(name)) return [{ kind: 'reason', where: name, why: 'it follows from itself in a circle', next: 'take out the link that closes the circle' }];
    if (quotes.length > 0 || [...higher].some((one) => (graph.get(one)?.quotes.length ?? 0) > 0)) return [];
    return [{ kind: 'reason', where: name, why: 'nobody said it: no source stands above it', next: 'quote the words it follows from, or take the sentence out' }];
  });
}
