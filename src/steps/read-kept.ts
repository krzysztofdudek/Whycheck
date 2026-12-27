import { sentencesBehind } from '../core/checks/places.ts';
import { jsonIn, pointsAt, word } from '../core/prompts/answer.ts';
import { keptPrompt } from '../core/prompts/hunt.ts';
import { flat } from '../core/text/words.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { judged, remembered, together } from '../core/verdicts/judged.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { verdictLine } from '../core/verdicts/verdicts.ts';
import type { Outside } from '../ports/outside.ts';
import { confirmed } from './confirmed.ts';
import type { Change } from './find-change.ts';
import { codeChanged } from './find-change.ts';

// What no run shows: two people at once, locks, the order of writes, a stop in the middle.
export async function readKept(outside: Outside, change: Change, verdicts: Verdicts): Promise<Judged> {
  const { now, codeNow } = change;
  const all = codeChanged(change).flatMap((path) => {
    const sentences = sentencesBehind(path, now.graph, codeNow.names).filter(({ at }) => at.some(({ file }) => file === path)).map(({ text }) => flat(text));
    const code = outside.files.read(path) ?? '';
    const prompt = keptPrompt(path, code, sentences, now.terms);
    return sentences.length === 0 ? [] : [{ path, sentences, code, prompt, line: verdictLine('kept', prompt) }];
  });
  const { ask, known } = remembered(all, verdicts);
  return together([known, ...(await Promise.all(ask.map(async ({ path, sentences, code, prompt, line }) => {
    const found = jsonIn((await outside.models.ask({ who: 'strong', shape: 'list', fits: (one) => pointsAt(one, sentences.length), system: 'You read code beside what was agreed.', prompt })) ?? '', '[');
    if (!pointsAt(found, sentences.length)) return judged({ silent: [path] });
    const rows = code.split('\n').map(flat);
    const findings = (found as { n: number; situation?: unknown; line?: unknown }[]).map(({ n, situation, line: at }) => ({ n: 0, text: `${word(situation)} The graph says: ${sentences[n]}\n${word(at)}` }));
    return confirmed(outside, prompt, findings, [{
      line, where: path,
      fault: (why) => {
        const [what = '', at = ''] = why.split('\n');
        const row = rows.indexOf(flat(at)) + 1;
        return { kind: 'broken', where: row === 0 ? path : `${path}:${row}`, why: what, next: 'mend it here' };
      },
    }]);
  })))]);
}
