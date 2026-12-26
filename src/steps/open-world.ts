import type { Cut } from '../core/checks/fates.ts';
import { readCuts } from '../core/checks/fates.ts';
import type { Example } from '../core/examples/example.ts';
import { readExamples } from '../core/examples/example.ts';
import type { Area } from '../core/graph/areas.ts';
import { areasOf } from '../core/graph/areas.ts';
import { readGraph } from '../core/graph/read-graph.ts';
import { readSource } from '../core/graph/read-source.ts';
import type { Graph, Source } from '../core/graph/sentence.ts';
import type { Settings } from '../core/settings/settings.ts';
import { readSettings } from '../core/settings/settings.ts';
import type { Files } from '../ports/files.ts';

export interface World {
  settings: Settings;
  graph: Graph;
  sources: ReadonlyMap<string, Source>;
  areas: readonly Area[];
  examples: readonly Example[];
  cuts: readonly Cut[];
}

const EMPTY: World = { settings: readSettings('covers: []'), graph: new Map(), sources: new Map(), areas: [], examples: [], cuts: [] };

// folder is the copy of an earlier commit, or empty for the files as they are now.
export function openWorld(files: Files, folder: string | null): World {
  if (folder === null || (folder !== '' && files.read(`${folder}/.whycheck/config.yaml`) === null)) return EMPTY;
  const top = `${folder === '' ? '' : `${folder}/`}.whycheck`;
  const all = (kind: string, ending: string): { name: string; text: string }[] =>
    files.list(`${top}/${kind}`).filter((file) => file.endsWith(ending)).map((file) => ({ name: file.slice(0, -ending.length), text: files.read(`${top}/${kind}/${file}`) ?? '' }));
  const graph = readGraph(all('graph', '.yaml').map(({ name, text }) => ({ area: name, text })));
  return {
    settings: readSettings(files.read(`${top}/config.yaml`)),
    graph,
    sources: new Map(all('sources', '.md').map(({ name, text }) => [name, readSource(name, text)])),
    areas: areasOf(graph, new Map(all('contracts', '.md').map(({ name, text }) => [name, text]))),
    examples: all('examples', '.jsonl').flatMap(({ name, text }) => readExamples(name, text)),
    cuts: all('cuts', '.yaml').flatMap(({ name, text }) => readCuts(name, text)),
  };
}
