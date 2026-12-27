import { sentencesBehind } from '../core/checks/places.ts';
import type { Graph } from '../core/graph/sentence.ts';
import { jsonIn, word } from '../core/prompts/answer.ts';
import { insidePrompt } from '../core/prompts/build.ts';
import { agreedText } from '../core/prompts/graph-text.ts';
import { flat } from '../core/text/words.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { verdictLine } from '../core/verdicts/verdicts.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { judged, remembered, together } from '../core/verdicts/judged.ts';
import type { Outside } from '../ports/outside.ts';
import { confirmed } from './confirmed.ts';
import type { Change } from './find-change.ts';
import { codeChanged } from './find-change.ts';

const SYSTEM = 'You read code beside the sentences that justify it.';

interface Asked {
  path: string;
  code: string;
  prompt: string;
  line: string;
}

function questions({ files }: Outside, change: Change): Asked[] {
  const { now, codeNow } = change;
  return codeChanged(change).flatMap((path) => {
    const code = files.read(path) ?? '';
    // A picture or another binary file says nothing to a reader.
    if (code.includes('\0')) return [];
    const behind = sentencesBehind(path, now.graph, codeNow.names);
    const contracts = now.areas.filter(({ name }) => behind.some(({ area }) => area === name)).map(({ contract }) => contract);
    const near = behind.map(agreedText);
    const others = [...now.graph.values()].filter((one) => !behind.includes(one)).map(agreedText);
    const line = verdictLine('inside', JSON.stringify([path, code, near, contracts]));
    const prompt = insidePrompt({ path, code, near, others, contracts, terms: now.terms });
    return [{ path, code, prompt, line }];
  });
}

// Do other sentences stand behind this file than before the change? Then its old lines may have lost their reason.
function reasonMoved({ before, now, codeBefore, codeNow }: Change, path: string): boolean {
  const said = (graph: Graph, names: Change['codeNow']['names']): string => sentencesBehind(path, graph, names).map((one) => `${one.name} ${agreedText(one)}`).sort().join('\n');
  return said(before.graph, codeBefore.names) !== said(now.graph, codeNow.names);
}

// Says of a line whether it stood there before the change, while the sentences behind the file stayed the same.
function oldLines({ files }: Outside, change: Change, { path, code }: Asked): (line: string) => boolean {
  const before = change.copy === null || reasonMoved(change, path) ? null : files.read(`${change.copy}/${path}`);
  const [old, lines] = [before ?? '', code].map((text) => text.split('\n').map(flat));
  const count = (all: readonly string[] | undefined, line: string): number => (all ?? []).filter((one) => one === line).length;
  // A line that stands more often than before may be a new one.
  return (line) => line !== '' && count(old, line) > 0 && count(lines, line) <= count(old, line);
}

async function readOne(outside: Outside, change: Change, asked: Asked): Promise<Judged> {
  const { path, code, prompt, line } = asked;
  const found = jsonIn((await outside.models.ask({ who: 'small', shape: 'list', system: SYSTEM, prompt })) ?? '', '[');
  if (!Array.isArray(found)) return judged({ silent: [path] });
  const lines = code.split('\n').map(flat);
  const isOld = oldLines(outside, change, asked);
  const all = (found as { what?: unknown; line?: unknown }[]).map((one) => ({ what: word(one.what), line: flat(word(one.line)) }));
  // What is old is debt, and told only when everything is looked at. The file is then not recorded as passed.
  const told = change.full ? all : all.filter((one) => !isOld(one.line));
  const said = await confirmed(outside, prompt, told.map((one) => ({ n: 0, text: `${one.what}\n${one.line}` })), [{
    line, where: path,
    fault: (why) => {
      const [what = '', at = ''] = why.split('\n');
      const row = lines.indexOf(at) + 1;
      return { kind: 'unasked', where: row === 0 ? path : `${path}:${row}`, why: `${what}; no sentence asks for it`, next: 'write the sentence with its source, or take the code out', ...(isOld(at) ? { old: true as const } : {}) };
    },
  }]);
  return told.length < all.length ? { ...said, passed: [] } : said;
}

export async function readInsides(outside: Outside, change: Change, verdicts: Verdicts): Promise<Judged> {
  const { ask, known } = remembered(questions(outside, change), verdicts);
  return together([known, ...(await Promise.all(ask.map((one) => readOne(outside, change, one))))]);
}
