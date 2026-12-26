import type { Graph } from './sentence.ts';

export function changedSentences(before: Graph, now: Graph): Set<string> {
  const content = (graph: Graph, name: string): string => {
    const found = graph.get(name);
    return found === undefined ? '' : JSON.stringify([found.text, found.quotes, found.parents, found.chosen, found.agreed, found.at]);
  };
  return new Set([...new Set([...before.keys(), ...now.keys()])].filter((name) => content(before, name) !== content(now, name)));
}

export function meaningChanged(before: Graph, now: Graph): Set<string> {
  return new Set([...new Set([...before.keys(), ...now.keys()])].filter((name) => before.get(name)?.text !== now.get(name)?.text));
}

export function touchedBy(changed: ReadonlySet<string>, graph: Graph): Set<string> {
  const touched = new Set(changed);
  for (const name of touched) for (const [below, { parents }] of graph) if (parents.includes(name)) touched.add(below);
  return touched;
}

export function above(name: string, graph: Graph): Set<string> {
  const found = new Set<string>();
  const queue = [name];
  for (const one of queue) {
    for (const parent of graph.get(one)?.parents ?? []) {
      if (!found.has(parent)) queue.push(parent);
      found.add(parent);
    }
  }
  return found;
}
