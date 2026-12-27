import type { Result } from '../core/examples/example.ts';
import { resultText } from '../core/examples/example.ts';
import { saidBy } from '../core/prompts/graph-text.ts';
import type { Reading } from '../core/prompts/clash.ts';
import { clashPrompt, clashSystem, readClash } from '../core/prompts/clash.ts';
import type { Answer } from '../core/report/fault.ts';
import { columns, faultText } from '../core/report/fault.ts';
import { cut } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import type { Counted } from '../steps/count-effects.ts';
import { countEffects } from '../steps/count-effects.ts';
import type { World } from '../steps/open-world.ts';
import { TOP, openWorld } from '../steps/open-world.ts';
import { worthAClash } from '../steps/worth-a-clash.ts';

export interface ClashOptions {
  words: string;
  talk: string;
  // The words come from a hook, so words that say nothing about the product print nothing.
  message: boolean;
}

function part(title: string, rows: readonly (readonly string[])[]): string {
  return rows.length === 0 ? '' : `${title}\n${columns(rows)}\n`;
}

function one(result: Result | null): string {
  if (result === null) return '?';
  return 'gives' in result ? cut(resultText(result), 160) : `throws ${cut(result.throws, 80)}`;
}

function effect({ call, now, then }: Counted): string[] {
  if (now === null) return [cut(call, 200), 'not counted'];
  return [cut(call, 200), `now ${one(now)}`, then === null ? 'then not counted' : `then ${one(then)}`, then === null ? '' : 'counted'];
}

function report(reading: Reading, counted: readonly Counted[], { graph, sources }: World): string {
  const text = (name: string): string => graph.get(name)?.text ?? '';
  const by = (name: string): string => saidBy(graph, name, sources);
  const known = reading.already.filter((name) => graph.has(name));
  return [
    part('already so', known.map((name) => [name, `${text(name)} (${by(name)})`])),
    part('changes', reading.changes.map(({ sentence, text: after }) => [sentence ?? 'a new sentence', sentence === null ? after : `now:  ${text(sentence)} (${by(sentence)})\n${' '.repeat(6)}then: ${after === '' ? 'taken away' : after}`])),
    part('against', reading.against.map(({ sentence, why }) => [sentence, `${why}${graph.has(sentence) ? ` (${by(sentence)})` : ''}`])),
    part('comes out differently', counted.filter(({ now, then }) => now === null || then === null || resultText(now) !== resultText(then)).map(effect)),
    part('abuse', reading.abuse.map((line) => [line])),
    part('not said', reading.missing.map(({ what, propose }) => [what, `proposed: ${propose}`])),
  ].join('');
}

export async function clash(outside: Outside, { words, talk, message }: ClashOptions): Promise<Answer> {
  const world = openWorld(outside.files, TOP);
  if (world.graph.size === 0) return { text: message ? '' : 'whycheck: the graph is empty, so there is nothing to hold these words against\n', exit: 0 };
  const system = clashSystem(world.graph, world.sources, world.areas);
  if (message && !(await worthAClash(outside.models, world.settings, words, talk))) return { text: '', exit: 0 };
  const answer = await outside.models.ask({ model: world.settings.models.talk, effort: 'low', system, prompt: clashPrompt(words, talk) });
  const reading = answer === null ? null : readClash(answer);
  if (reading === null) {
    return { text: faultText({ kind: 'clash', where: 'the words', why: `the model did not answer: ${outside.models.problem()}`, next: 'say that the effects are not known, change nothing, and run whycheck clash again' }), exit: 2 };
  }
  const counted = await countEffects(outside, world, reading);
  return { text: `${report(reading, counted, world)}\nwhycheck: read ${world.graph.size} sentences and changed nothing\n`, exit: 0 };
}
