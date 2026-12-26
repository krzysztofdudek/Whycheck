import { sentencesBehind } from '../core/checks/places.ts';
import type { Sentence } from '../core/graph/sentence.ts';
import { jsonIn, word } from '../core/prompts/answer.ts';
import { confirmPrompt, insidePrompt } from '../core/prompts/build.ts';
import type { Fault } from '../core/report/fault.ts';
import { matches } from '../core/text/glob.ts';
import { flat } from '../core/text/words.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { isJudged, readVerdicts, verdictLine, verdictsText } from '../core/verdicts/verdicts.ts';
import type { Outside } from '../ports/outside.ts';
import type { Change } from './find-change.ts';

const VERDICTS = '.whycheck/verdicts';
const SYSTEM = 'You read code beside the sentences that justify it.';

export interface Insides {
  faults: Fault[];
  read: number;
  silent: string[];
}

interface Asked {
  path: string;
  code: string;
  prompt: string;
  line: string;
}

export function unanswered(paths: readonly string[]): Fault[] {
  return paths.map((where) => ({ kind: 'not read', where, why: 'the model did not answer, so nobody knows whether this file does more than was agreed', next: 'run whycheck check again' }));
}

function agreed({ text, chosen }: Sentence): string {
  return `- ${flat(text)}${chosen === null ? '' : ` decided: ${flat(chosen)}`}`;
}

function questions({ files }: Outside, { now, codeNow, files: changed }: Change, verdicts: Verdicts): Asked[] {
  return [...changed].filter((path) => matches(path, now.settings.covers) && codeNow.files.has(path)).sort().flatMap((path) => {
    const code = files.read(path) ?? '';
    const behind = sentencesBehind(path, now.graph, codeNow.names);
    const contracts = now.areas.filter(({ name }) => behind.some(({ area }) => area === name)).map(({ contract }) => contract);
    const near = behind.map(agreed);
    const others = [...now.graph.values()].filter((one) => !behind.includes(one)).map(agreed);
    const line = verdictLine('inside', JSON.stringify([path, code, near, contracts]));
    const prompt = insidePrompt({ path, code, near, others, contracts });
    return isJudged(verdicts, line) ? [] : [{ path, code, prompt, line }];
  });
}

async function readOne({ models }: Outside, { now }: Change, { path, code, prompt }: Asked): Promise<Fault[] | null> {
  const answer = await models.ask({ model: now.settings.models.read, effort: 'medium', system: SYSTEM, prompt });
  const found = answer === null ? undefined : jsonIn(answer, '[');
  if (!Array.isArray(found)) return null;
  const lines = code.split('\n').map(flat);
  const faults = await Promise.all((found as { what?: unknown; line?: unknown }[]).map(async (one) => {
    const said = await models.ask({ model: now.settings.models.talk, effort: 'low', system: SYSTEM, prompt: confirmPrompt(prompt, `${word(one.what)}\n${word(one.line)}`) });
    if (said === null) return null;
    if (!/^\W*yes\b/i.test(said)) return [];
    const at = lines.indexOf(flat(word(one.line))) + 1;
    return [{ kind: 'unasked', where: at === 0 ? path : `${path}:${at}`, why: `${word(one.what)}; no sentence asks for it`, next: 'write the sentence with its source, or take the code out' }];
  }));
  return faults.includes(null) ? null : faults.flatMap((one) => one ?? []);
}

export async function readInsides(outside: Outside, change: Change): Promise<Insides> {
  const verdicts = readVerdicts(outside.files.read(VERDICTS));
  const asked = questions(outside, change, verdicts);
  const answers = await Promise.all(asked.map(async (one) => ({ one, faults: await readOne(outside, change, one) })));
  const passed = answers.filter(({ faults }) => faults?.length === 0).map(({ one }) => one.line);
  if (passed.length > 0) outside.files.write(VERDICTS, verdictsText([...verdicts, ...passed]));
  return { faults: answers.flatMap(({ faults }) => faults ?? []), read: asked.length, silent: answers.filter(({ faults }) => faults === null).map(({ one }) => one.path) };
}
