import type { Cut } from '../core/checks/fates.ts';
import { readCuts } from '../core/checks/fates.ts';
import type { HardQuestions } from '../core/checks/hard-questions.ts';
import { readQuestions } from '../core/checks/hard-questions.ts';
import type { Example, Unsettled } from '../core/examples/example.ts';
import { readExamples } from '../core/examples/example.ts';
import type { Story } from '../core/examples/story.ts';
import { readStories } from '../core/examples/story.ts';
import type { Area } from '../core/graph/areas.ts';
import { areasOf } from '../core/graph/areas.ts';
import { readGraph } from '../core/graph/read-graph.ts';
import { readSource } from '../core/graph/read-source.ts';
import type { Graph, Source } from '../core/graph/sentence.ts';
import type { Term } from '../core/graph/terms.ts';
import { readTerms } from '../core/graph/terms.ts';
import { Stopped } from '../core/report/fault.ts';
import type { Settings } from '../core/settings/settings.ts';
import { readSettings } from '../core/settings/settings.ts';
import type { Files } from '../ports/files.ts';

export interface World {
  settings: Settings;
  graph: Graph;
  terms: readonly Term[];
  sources: ReadonlyMap<string, Source>;
  areas: readonly Area[];
  examples: readonly Example[];
  unsettled: readonly Unsettled[];
  cuts: readonly Cut[];
  stories: readonly Story[];
  questions: readonly HardQuestions[];
}

const EMPTY: World = { settings: readSettings('covers: []'), graph: new Map(), terms: [], sources: new Map(), areas: [], examples: [], unsettled: [], cuts: [], stories: [], questions: [] };

export const TOP = '.whycheck';

function gone(where: string): never {
  throw new Stopped({ kind: 'file', where, why: 'it is listed and cannot be read', next: 'run the command again' });
}

// top is the folder of the graph: .whycheck now, or the same in a copy of an earlier commit.
export function openWorld(files: Files, top: string | null): World {
  if (top === null || (top !== TOP && files.read(`${top}/config.yaml`) === null)) return EMPTY;
  const all = (kind: string, ending: string): { name: string; text: string }[] =>
    files.list(`${top}/${kind}`).filter((file) => file.endsWith(ending)).map((file) => ({ name: file.slice(0, -ending.length), text: files.read(`${top}/${kind}/${file}`) ?? gone(`${kind}/${file}`) }));
  const graph = readGraph(all('graph', '.yaml').map(({ name, text }) => ({ area: name, text })));
  const terms = readTerms(files.read(`${top}/terms.yaml`));
  const known = all('examples', '.jsonl').flatMap(({ name, text }) => readExamples(name, text));
  return {
    // An earlier commit may have settings that a later version does not know, and nothing is decided by them.
    settings: top === TOP ? readSettings(files.read(`${top}/config.yaml`)) : EMPTY.settings,
    graph,
    terms,
    sources: new Map(all('sources', '.md').map(({ name, text }) => [name, readSource(name, text)])),
    areas: areasOf(graph, new Map(all('contracts', '.md').map(({ name, text }) => [name, text])), terms),
    examples: known.filter((one): one is Example => one.result !== null),
    unsettled: known.filter(({ result }) => result === null),
    cuts: all('cuts', '.yaml').flatMap(({ name, text }) => readCuts(name, text)),
    stories: all('stories', '.jsonl').flatMap(({ name, text }) => readStories(name, text)),
    questions: all('questions', '.yaml').map(({ name, text }) => readQuestions(name, text)),
  };
}
