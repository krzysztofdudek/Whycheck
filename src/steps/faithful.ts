import type { Sentence } from '../core/graph/sentence.ts';
import { jsonIn, word } from '../core/prompts/answer.ts';
import { confirmPrompt, faithfulPrompt, groundsOf } from '../core/prompts/compile.ts';
import type { Fault } from '../core/report/fault.ts';
import { QUESTIONS } from '../core/sieve/questions.ts';
import { features, suspicion } from '../core/sieve/weigh.ts';
import { WEIGHTS } from '../core/sieve/weights.ts';
import { flat } from '../core/text/words.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { groupsOf, judged, remembered, together } from '../core/verdicts/judged.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { verdictLine } from '../core/verdicts/verdicts.ts';
import type { Shape } from '../ports/models.ts';
import type { Outside } from '../ports/outside.ts';
import type { Change } from './find-change.ts';

const AT_ONCE = 6;
// A changed sentence may have lost what an older source said. One question about it is enough to send it to the judge.
const LOST = 0.3;

// Under chosen these words say that a person agreed to all of the sentence, so there is nothing it could add.
const WHOLE = /^the whole sentence\b/i;

// What was agreed as a whole is still thought over when a sentence it follows from says something else now.
function movedAbove({ before, now }: Change, { name, parents }: Sentence): boolean {
  return before.graph.has(name) && parents.some((parent) => before.graph.get(parent)?.text !== now.graph.get(parent)?.text || before.graph.get(parent)?.chosen !== now.graph.get(parent)?.chosen);
}

interface Asked {
  one: Sentence;
  line: string;
}

async function suspected({ sieve }: Outside, { now, before }: Change, { one }: Asked): Promise<boolean> {
  const { model } = now.settings.decisions;
  const weights = WEIGHTS[model];
  if (one.chosen !== null || now.settings.private || weights === undefined) return true;
  const answers = await sieve.ask(model, { from: groundsOf(one, now.graph), sentence: flat(one.text) }, QUESTIONS);
  if (answers === null) return true;
  const old = before.graph.get(one.name);
  return suspicion(features(answers), weights) >= weights.limit || (old !== undefined && old.text !== one.text && (answers.lost1 ?? 0) >= LOST);
}

function fault(one: Sentence, situation: string): Fault {
  return { kind: 'unfaithful', where: one.name, why: `it is not what it follows from: ${situation}`, next: 'say what was said, or put what you decided under chosen and ask for a yes' };
}

// A finding counts when a second reading of that one sentence confirms it.
async function confirmed(ask: (prompt: string, shape: Shape) => Promise<string | null>, prompt: string, situation: string): Promise<boolean | null> {
  const said = await ask(confirmPrompt(prompt, situation), 'words');
  return said === null ? null : /^\W*yes\b/i.test(said);
}

async function judge({ models }: Outside, { now }: Change, group: readonly Asked[]): Promise<Judged> {
  const ask = (prompt: string, shape: Shape): Promise<string | null> => models.ask({ who: 'strong', shape, system: 'You compare what was written down with what was said.', prompt });
  const answer = await ask(faithfulPrompt(group.map(({ one }) => one), now.graph, now.terms), 'list');
  const found = jsonIn(answer ?? '', '[');
  if (!Array.isArray(found)) return judged({ silent: group.map(({ one }) => one.name) });
  const named = (found as { n?: unknown; situation?: unknown }[]).flatMap(({ n, situation }) => (typeof n === 'number' && group[n] !== undefined ? [{ asked: group[n], situation: word(situation) }] : []));
  const right = await Promise.all(named.map(({ asked, situation }) => confirmed(ask, faithfulPrompt([asked.one], now.graph, now.terms), situation)));
  const wrong = named.filter((_, index) => right[index] === true);
  const silent = named.filter((_, index) => right[index] === null).map(({ asked }) => asked);
  return judged({ faults: wrong.map(({ asked, situation }) => fault(asked.one, situation)), failed: wrong.map(({ asked, situation }) => [asked.line, [fault(asked.one, situation)]]), silent: silent.map(({ one }) => one.name), passed: group.filter((one) => !silent.includes(one) && !wrong.some(({ asked }) => asked === one)).map(({ line }) => line) });
}

// Does each touched sentence say what its words say, no more and no less?
export async function readFaithful(outside: Outside, change: Change, verdicts: Verdicts): Promise<Judged> {
  const { now, touched } = change;
  const { ask: asked, known } = remembered([...now.graph.values()].filter(({ name }) => touched.has(name)).map((one) => ({ one, line: verdictLine('follows', JSON.stringify([groundsOf(one, now.graph), one.chosen, one.text])) })), verdicts);
  const doubts = await Promise.all(asked.map((one) => (WHOLE.test(one.one.chosen ?? '') && !movedAbove(change, one.one) ? false : suspected(outside, change, one))));
  const clear = asked.filter((_, index) => doubts[index] !== true).map(({ line }) => line);
  const read = await Promise.all(groupsOf(asked.filter((_, index) => doubts[index] === true), AT_ONCE).map((group) => judge(outside, change, group)));
  return together([known, judged({ passed: clear }), ...read]);
}
