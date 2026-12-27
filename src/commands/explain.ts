import { hasConsent } from '../core/checks/consent.ts';
import { brokenExamples, isFresh } from '../core/checks/examples.ts';
import type { Code } from '../core/checks/places.ts';
import { isThere, placesOf } from '../core/checks/places.ts';
import type { Sentence } from '../core/graph/sentence.ts';
import { parsePlace, placeText } from '../core/places/place.ts';
import { reachedFrom, usesBetween } from '../core/places/reached.ts';
import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import { flat, nearest } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import type { World } from '../steps/open-world.ts';
import { TOP, openWorld } from '../steps/open-world.ts';
import { readCode } from '../steps/read-code.ts';

function sourcesAbove({ quotes, parents }: Sentence, world: World, path: readonly string[]): string[] {
  const pad = '  '.repeat(path.length + 1);
  const own = quotes.map(({ source, quote }) => {
    const said = world.sources.get(source);
    return `${pad}"${flat(quote)}"   ${said === undefined ? source : `${said.who}, ${said.when}`}`;
  });
  return [...own, ...parents.flatMap((name) => {
    const parent = world.graph.get(name);
    return [`${pad}${name}`, ...(parent === undefined || path.includes(name) ? [] : sourcesAbove(parent, world, [...path, name]))];
  })];
}

async function stateOf({ product }: Outside, one: Sentence, world: World, code: Code): Promise<string> {
  if (one.asks !== null) return 'a question waits';
  if (!hasConsent(one)) return 'no yes';
  if (one.at.length === 0) return 'approved, no place';
  if (one.at.some((place) => !isThere(place, code))) return 'approved, to be built';
  const own = world.examples.filter(({ of }) => of === one.name);
  if (own.some((example) => !isFresh(example, world.areas))) return 'approved, examples not fresh';
  const results = await product.run('', own, world.settings);
  return brokenExamples(own.map((example, index) => ({ example, result: results[index] ?? null }))).length > 0 ? 'approved, broken' : 'approved, kept';
}

async function explained(outside: Outside, one: Sentence, { world, code }: { world: World; code: Code }): Promise<string> {
  const lines = [`${one.name}   ${await stateOf(outside, one, world, code)}`, `  ${flat(one.text)}`, '  from', ...sourcesAbove(one, world, [one.name])];
  if (one.chosen !== null) {
    const by = one.agreed === null ? undefined : world.sources.get(one.agreed.source);
    lines.push('  chosen', `    ${flat(one.chosen)}   ${hasConsent(one) && by !== undefined ? `yes: ${by.who}, ${by.when}` : 'no yes'}`);
  }
  if (one.asks !== null) lines.push('  asks', `    ${flat(one.asks.text)}${one.asks.until === null ? '' : `   until then: ${flat(one.asks.until)}`}`, ...one.asks.options.map(({ choice, means }) => `    - ${flat(choice)}: ${flat(means)}`));
  if (one.at.length > 0) lines.push('  at', ...one.at.map((place) => `    ${placeText(place)}   ${world.examples.filter(({ of, at }) => of === one.name && placeText(at) === placeText(place)).length} examples`));
  const below = [...world.graph.values()].filter(({ parents }) => parents.includes(one.name)).map(({ name }) => `    ${name}`);
  if (below.length > 0) lines.push('  below it', ...below);
  return `${lines.join('\n')}\n`;
}

export async function explain(outside: Outside, asked: string): Promise<Answer> {
  const world = openWorld(outside.files, TOP);
  const code = await readCode(outside, await outside.git.tracked(), '', world.settings);
  const sentence = world.graph.get(asked);
  if (sentence !== undefined) return { text: await explained(outside, sentence, { world, code }), exit: 0 };
  const uses = usesBetween(code.names);
  const place = parsePlace(asked);
  const leads = [...world.graph.values()].filter((one) => {
    const reached = [...reachedFrom(placesOf(new Map([[one.name, one]]), code.names), uses)];
    return reached.some((name) => (place.name === null ? name.startsWith(`${place.file}#`) : name === asked)) || one.at.some(({ file }) => file === asked);
  });
  if (leads.length > 0) return { text: (await Promise.all(leads.map((one) => explained(outside, one, { world, code })))).join('\n'), exit: 0 };
  const near = nearest(asked, [...world.graph.keys(), ...placesOf(world.graph, code.names)], 3).join(', ');
  throw new Stopped({ kind: 'explain', where: asked, why: 'it is no sentence, and no sentence leads to a place of this name', next: near === '' ? 'write the first sentence' : `did you mean ${near}?` });
}
