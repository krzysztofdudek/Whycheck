import { placeIn } from '../core/graph/areas.ts';
import { changedArea } from '../core/checks/areas-touched.ts';
import type { Difference } from '../core/checks/unasked.ts';
import { differences, unaskedDifferences } from '../core/checks/unasked.ts';
import { sentencesBehind } from '../core/checks/places.ts';
import type { Example } from '../core/examples/example.ts';
import { resultText } from '../core/examples/example.ts';
import { callsIn } from '../core/prompts/calls.ts';
import { changedPrompt, keptPrompt } from '../core/prompts/hunt.ts';
import { jsonIn, word } from '../core/prompts/answer.ts';
import { confirmBroken } from '../core/prompts/confirm.ts';
import { matches } from '../core/text/glob.ts';
import { flat } from '../core/text/words.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { judged, settledFor, together } from '../core/verdicts/judged.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { isJudged, verdictLine } from '../core/verdicts/verdicts.ts';
import type { Shape } from '../ports/models.ts';
import type { Outside } from '../ports/outside.ts';
import { proven, runOwn } from './builds.ts';
import type { Change } from './find-change.ts';
import { trialBuild } from './trial-build.ts';

function codeChanged({ files, now, codeNow }: Change): string[] {
  return [...files].filter((path) => matches(path, now.settings.covers) && codeNow.files.has(path)).sort();
}

// A change that brings the code to what a build from the graph alone gives was asked for: it mends.
async function notAsked(outside: Outside, { now }: Change, found: readonly Difference[]): Promise<{ told: Difference[]; unknown: boolean }> {
  const read = await Promise.all(now.areas.map(async (area) => {
    const own = found.filter(({ example }) => example.area === area.name);
    const calls = own.map(({ example }) => ({ name: example.at.name ?? '', args: example.args }));
    const right = proven(outside, area);
    const results = calls.length === 0 ? [] : right === null ? await trialBuild(outside, { area, calls }) : await runOwn(outside, right, calls);
    return own.map((one, index) => ({ one, result: results[index] ?? null }));
  }));
  const all = read.flat();
  // Without a result of a build nobody knows whether the change was asked for.
  return { told: all.filter(({ one, result }) => result !== null && resultText(result) !== resultText(one.now)).map(({ one }) => one), unknown: all.some(({ result }) => result === null) };
}

// A model names calls that a change of code altered, and only those that really give another result are told.
export async function readChanges(outside: Outside, change: Change, verdicts: Verdicts): Promise<Judged> {
  const { copy, before, now, codeBefore, codeNow } = change;
  if (copy === null) return judged({});
  const still = now.areas.filter((area) => !changedArea(area, before.areas));
  return together(await Promise.all(codeChanged(change).filter((path) => codeBefore.files.has(path)).map(async (path) => {
    const behind = sentencesBehind(path, now.graph, codeNow.names);
    const areas = still.filter(({ name }) => behind.some(({ area }) => area === name));
    const [old, fresh] = [outside.files.read(`${copy}/${path}`), outside.files.read(path)];
    if (areas.length === 0 || old === null || fresh === null || old === fresh) return judged({});
    const prompt = changedPrompt(areas.map(({ contract }) => contract).join('\n\n'), old, fresh);
    const line = verdictLine('changes', prompt);
    if (isJudged(verdicts, line)) return judged({});
    const calls = callsIn(await outside.models.ask({ who: 'small', shape: 'list', system: 'You find what a change of code does.', prompt }));
    if (calls === null) return judged({ silent: [path] });
    const examples = calls.flatMap(({ name, args }): Example[] => areas.flatMap((area) => {
      const at = placeIn(area, name);
      return at === null ? [] : [{ area: area.name, of: area.name, said: '', graph: area.hash, at, args, result: { gives: null } }];
    }));
    const [was, is] = await Promise.all([outside.product.run(copy, examples, now.settings), outside.product.run('', examples, now.settings)]);
    const { told: found, unknown } = await notAsked(outside, change, differences(examples, was, is));
    return judged({ faults: unaskedDifferences(found, new Set()), passed: found.length === 0 && !unknown ? [line] : [], silent: unknown ? [path] : [] });
  })));
}

// What no run shows: two people at once, locks, the order of writes, a stop in the middle.
export async function readKept(outside: Outside, change: Change, verdicts: Verdicts): Promise<Judged> {
  const { now, codeNow } = change;
  return together(await Promise.all(codeChanged(change).map(async (path) => {
    const sentences = sentencesBehind(path, now.graph, codeNow.names).filter(({ at }) => at.some(({ file }) => file === path)).map(({ text }) => flat(text));
    if (sentences.length === 0) return judged({});
    const code = outside.files.read(path) ?? '';
    const prompt = keptPrompt(path, code, sentences, now.terms);
    const line = verdictLine('kept', prompt);
    const before = verdicts.failed.get(line);
    if (isJudged(verdicts, line) || before !== undefined) return judged({ faults: [...(before ?? [])] });
    const ask = (text: string, shape: Shape): Promise<string | null> => outside.models.ask({ who: 'strong', shape, system: 'You read code beside what was agreed.', prompt: text });
    const found = jsonIn((await ask(prompt, 'list')) ?? '', '[');
    if (!Array.isArray(found)) return judged({ silent: [path] });
    const lines = code.split('\n').map(flat);
    const read = await Promise.all((found as { n?: unknown; situation?: unknown; line?: unknown }[]).map(async ({ n, situation, line: at }) => {
      const sentence = typeof n === 'number' ? sentences[n] : undefined;
      if (sentence === undefined) return judged({});
      const said = await ask(confirmBroken(path, code, sentence, word(situation)), 'words');
      if (said === null) return judged({ silent: [path] });
      if (!/^\W*yes\b/i.test(said)) return judged({});
      const row = lines.indexOf(flat(word(at))) + 1;
      return judged({ faults: [{ kind: 'broken', where: row === 0 ? path : `${path}:${row}`, why: `${word(situation)} The graph says: ${sentence}`, next: 'mend it here' }] });
    }));
    return settledFor(line, together(read));
  })));
}
