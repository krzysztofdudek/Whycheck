import { sentencesBehind } from '../core/checks/places.ts';
import { jsonIn, pointsAt, word } from '../core/prompts/answer.ts';
import type { ChangedFile } from '../core/prompts/lines.ts';
import { linesPrompt } from '../core/prompts/lines.ts';
import { agreedText } from '../core/prompts/graph-text.ts';
import { flat } from '../core/text/words.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { judged, remembered, together } from '../core/verdicts/judged.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { verdictLine } from '../core/verdicts/verdicts.ts';
import type { Outside } from '../ports/outside.ts';
import { confirmed } from './confirmed.ts';
import type { Change } from './find-change.ts';
import { codeChanged } from './find-change.ts';

const MOST_AT_ONCE = 60_000;

interface Asked extends ChangedFile {
  line: string;
}

// Files that fit into one question together. One that is larger than that is asked alone.
function groupsOf(all: readonly Asked[]): Asked[][] {
  return all.reduce<Asked[][]>((groups, one) => {
    const last = groups.at(-1);
    if (last !== undefined && last.reduce((sum, { diff }) => sum + diff.length, 0) + one.diff.length <= MOST_AT_ONCE) last.push(one);
    else groups.push([one]);
    return groups;
  }, []);
}

function rowOf(code: string, line: string): string {
  const at = code.split('\n').map(flat).indexOf(flat(line)) + 1;
  return at === 0 ? '' : `:${at}`;
}

// Does a changed line do something that nobody asked for? Results do not show a cache or a swallowed error.
export async function readLines(outside: Outside, change: Change, verdicts: Verdicts): Promise<Judged> {
  const { now, codeNow, base } = change;
  const paths = codeChanged(change);
  const diffs = await outside.git.diff(base, paths);
  const all = paths.flatMap((path): Asked[] => {
    const diff = diffs.get(path) ?? '';
    const near = sentencesBehind(path, now.graph, codeNow.names).map(agreedText);
    return /^\+/m.test(diff) ? [{ path, diff, near, line: verdictLine('lines', JSON.stringify([path, diff, near])) }] : [];
  });
  const { ask, known } = remembered(all, verdicts);
  const read = await Promise.all(groupsOf(ask).map(async (group) => {
    const behind = new Set(group.flatMap(({ near }) => near));
    const prompt = linesPrompt(group, [...now.graph.values()].map(agreedText).filter((one) => !behind.has(one)), now.terms);
    const found = jsonIn((await outside.models.ask({ who: 'small', shape: 'list', fits: (one) => pointsAt(one, group.length), system: 'You read a change of code beside the sentences that justify it.', prompt })) ?? '', '[');
    if (!pointsAt(found, group.length)) return judged({ silent: group.map(({ path }) => path) });
    const findings = (found as { n: number; line?: unknown; what?: unknown }[]).map(({ n, line, what }) => ({ n, text: `${word(what)}\n${word(line)}` }));
    return confirmed(outside, prompt, findings, group.map(({ path, line }) => ({
      line, where: path,
      fault: (why) => {
        const [what = '', at = ''] = why.split('\n');
        return { kind: 'unasked', where: `${path}${rowOf(outside.files.read(path) ?? '', at)}`, why: `${what}; no sentence asks for it`, next: 'write the sentence with its source, or take the code out' };
      },
    })));
  }));
  return together([known, ...read]);
}
