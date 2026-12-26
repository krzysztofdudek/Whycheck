import { sentencesBehind } from '../core/checks/places.ts';
import type { Graph, Sentence } from '../core/graph/sentence.ts';
import { jsonIn, word } from '../core/prompts/answer.ts';
import { confirmPrompt, insidePrompt } from '../core/prompts/build.ts';
import { matches } from '../core/text/glob.ts';
import { flat } from '../core/text/words.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { verdictLine } from '../core/verdicts/verdicts.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { judged, remembered, settledFor, together } from '../core/verdicts/judged.ts';
import type { Outside } from '../ports/outside.ts';
import type { Change } from './find-change.ts';

const SYSTEM = 'You read code beside the sentences that justify it.';

interface Asked {
  path: string;
  code: string;
  prompt: string;
  line: string;
}

function agreed({ text, chosen }: Sentence): string {
  return `- ${flat(text)}${chosen === null ? '' : ` decided: ${flat(chosen)}`}`;
}

function questions({ files }: Outside, { now, codeNow, files: changed }: Change): Asked[] {
  return [...changed].filter((path) => matches(path, now.settings.covers) && codeNow.files.has(path)).sort().flatMap((path) => {
    const code = files.read(path) ?? '';
    const behind = sentencesBehind(path, now.graph, codeNow.names);
    const contracts = now.areas.filter(({ name }) => behind.some(({ area }) => area === name)).map(({ contract }) => contract);
    const near = behind.map(agreed);
    const others = [...now.graph.values()].filter((one) => !behind.includes(one)).map(agreed);
    const line = verdictLine('inside', JSON.stringify([path, code, near, contracts]));
    const prompt = insidePrompt({ path, code, near, others, contracts });
    return [{ path, code, prompt, line }];
  });
}

// Do other sentences stand behind this file than before the change? Then its old lines may have lost their reason.
function reasonMoved({ before, now, codeBefore, codeNow }: Change, path: string): boolean {
  const said = (graph: Graph, names: Change['codeNow']['names']): string => sentencesBehind(path, graph, names).map((one) => `${one.name} ${agreed(one)}`).sort().join('\n');
  return said(before.graph, codeBefore.names) !== said(now.graph, codeNow.names);
}

// Says of a line whether it stood there before the change, while the sentences behind the file stayed the same.
function oldLines({ files }: Outside, change: Change, { path, code }: Asked): (line: string) => boolean {
  const before = change.copy === null || reasonMoved(change, path) ? null : files.read(`${change.copy}/${path}`);
  const [old, lines] = [before ?? '', code].map((text) => text.split('\n').map(flat));
  const count = (all: readonly string[] | undefined, line: string): number => (all ?? []).filter((one) => one === line).length;
  // A line that stands more often than before may be a new one.
  return (line) => count(old, line) > 0 && count(lines, line) <= count(old, line);
}

async function readOne(outside: Outside, change: Change, asked: Asked): Promise<Judged> {
  const { path, code, prompt, line } = asked;
  const { models } = outside;
  const { read, talk } = change.now.settings.models;
  const found = jsonIn((await models.ask({ model: read, effort: 'medium', system: SYSTEM, prompt })) ?? '', '[');
  if (!Array.isArray(found)) return judged({ silent: [path] });
  const lines = code.split('\n').map(flat);
  const isOld = oldLines(outside, change, asked);
  const all = (found as { what?: unknown; line?: unknown }[]).map((one) => ({ what: word(one.what), line: flat(word(one.line)), old: isOld(flat(word(one.line))) }));
  // What is old is debt, and told only when everything is looked at. The file is then not recorded as passed.
  const told = change.full ? all : all.filter(({ old }) => !old);
  const said = together(await Promise.all(told.map(async (one) => {
    const answer = await models.ask({ model: talk, effort: 'low', system: SYSTEM, prompt: confirmPrompt(prompt, `${one.what}\n${one.line}`) });
    if (answer === null) return judged({ silent: [path] });
    if (!/^\W*yes\b/i.test(answer)) return judged({});
    const at = lines.indexOf(one.line) + 1;
    return judged({ faults: [{ kind: 'unasked', where: at === 0 ? path : `${path}:${at}`, why: `${one.what}; no sentence asks for it`, next: 'write the sentence with its source, or take the code out', ...(one.old ? { old: true } : {}) }] });
  })));
  return told.length < all.length && said.faults.length === 0 ? said : settledFor(line, said);
}

export async function readInsides(outside: Outside, change: Change, verdicts: Verdicts): Promise<Judged> {
  const { ask, known } = remembered(questions(outside, change), verdicts);
  return together([known, ...(await Promise.all(ask.map((one) => readOne(outside, change, one))))]);
}
