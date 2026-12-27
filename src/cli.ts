#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { systemClock } from './adapters/clock/clock.ts';
import { findRoot, openDisk, realPaths } from './adapters/disk/disk.ts';
import { openGit } from './adapters/git/git.ts';
import { openModels } from './adapters/models/models.ts';
import { openNames } from './adapters/names/names.ts';
import { openProduct } from './adapters/product/product.ts';
import { openScreens } from './adapters/screens/browser.ts';
import { openSieve } from './adapters/sieve/decisions.ts';
import { add } from './commands/add.ts';
import { agree } from './commands/agree.ts';
import { check } from './commands/check.ts';
import { clash } from './commands/clash.ts';
import { diff } from './commands/diff.ts';
import { docs } from './commands/docs.ts';
import { doctor } from './commands/doctor.ts';
import { examples } from './commands/examples.ts';
import { explain } from './commands/explain.ts';
import { holes } from './commands/holes.ts';
import { init } from './commands/init.ts';
import { open } from './commands/open.ts';
import { overrule } from './commands/overrule.ts';
import { owner } from './commands/owner.ts';
import { prime } from './commands/prime.ts';
import { say } from './commands/say.ts';
import { accept, stories } from './commands/stories.ts';
import type { Settings } from './core/settings/settings.ts';
import { OWN, SHARED, readSettings } from './core/settings/settings.ts';
import type { Answer } from './core/report/fault.ts';
import { Stopped, faultText } from './core/report/fault.ts';
import type { Models } from './ports/models.ts';
import type { Outside } from './ports/outside.ts';
import type { Sieve } from './ports/sieve.ts';

const USAGE = `When somebody speaks
  whycheck clash "<words>"                              what their words would cause
  whycheck add "<who>" "<matter>" --where "<where>"     keeps words from standard input as a source
  whycheck agree "<who>" "<words>" <sentence>...        their yes to what the agent chose
  whycheck stories <area>                               how it works in life, to show them
  whycheck accept <set> "<who>" "<words>" [--except 2,5]
  whycheck owner                                        what waits for a person, as JSON
  whycheck say <sentence> "<who>" "<words>"             their answer to a question
  whycheck overrule <place> "<who>" "<words>"           a finding of a model that is none

When you write
  whycheck explain <sentence or place>                  up to the words, down to the code
  whycheck open [<area>]                                what waits
  whycheck holes [<area>...]                            what the sentences leave open
  whycheck examples [<area>...]                         new examples from three independent builds
  whycheck diff [--base <ref>] [--all]                  what comes out differently
  whycheck check [--base <ref>] [--full] [--graph] [--no-models]

  whycheck init [<files>...]    whycheck doctor    whycheck docs [<topic>]    whycheck prime

With --scope <folder>, or WHYCHECK_SCOPE, the graph lies in that folder and not in the repository.
`;

const OPTIONS = {
  base: { type: 'string' }, full: { type: 'boolean' }, graph: { type: 'boolean' }, 'no-models': { type: 'boolean' }, all: { type: 'boolean' },
  talk: { type: 'string' }, message: { type: 'boolean' }, where: { type: 'string' }, except: { type: 'string' }, scope: { type: 'string' },
} as const;

const NOBODY: Models = { ask: async () => null, problem: () => 'no model was to be asked' };
const NO_DECISIONS: Sieve = { ask: async () => null };

function openOutside(root: string, scope: string | null, noModels: boolean): Outside {
  const real = realPaths(root, scope);
  const files = openDisk(real);
  const settings = (): Settings => readSettings(files.read(SHARED), files.read(OWN));
  return {
    files,
    git: openGit(root, real, '.whycheck/.local/base'),
    graphGit: scope === null ? null : openGit(scope, real, '.whycheck/.local/graph'),
    models: noModels ? NOBODY : openModels(() => settings().models.provider, process.env),
    sieve: noModels ? NO_DECISIONS : openSieve(() => settings().decisions.provider, process.env),
    screens: openScreens(real, process.env),
    product: openProduct(real),
    names: openNames(),
    clock: systemClock,
  };
}

const readArguments = (args: string[]) => parseArgs({ args, options: OPTIONS, allowPositionals: true });

interface Asked {
  outside: Outside;
  rest: string[];
  values: ReturnType<typeof readArguments>['values'];
}

function input(): string {
  return readFileSync(0, 'utf8');
}

const COMMANDS: Readonly<Record<string, (asked: Asked) => Promise<Answer>>> = {
  clash: ({ outside, rest, values }) => clash(outside, { words: rest.join(' ') || input(), talk: values.talk === undefined ? '' : readFileSync(values.talk, 'utf8'), message: values.message === true }),
  add: ({ outside, rest: [who = '', matter = ''], values }) => add(outside, { who, matter, where: values.where ?? '', words: input() }),
  agree: ({ outside, rest: [who = '', words = '', ...names] }) => agree(outside, { who, words, names }),
  stories: ({ outside, rest }) => stories(outside, rest.join(' ')),
  accept: ({ outside, rest: [set = '', who = '', words = ''], values }) => accept(outside, { set, who, words, except: (values.except ?? '').split(',').map(Number) }),
  owner: ({ outside }) => owner(outside),
  say: ({ outside, rest: [sentence = '', who = '', words = ''] }) => say(outside, { sentence, who, words }),
  explain: ({ outside, rest }) => explain(outside, rest.join(' ')),
  open: ({ outside, rest }) => open(outside, rest.join(' ') || null),
  holes: ({ outside, rest }) => holes(outside, rest),
  examples: ({ outside, rest }) => examples(outside, rest),
  diff: ({ outside, values }) => diff(outside, { base: values.base ?? null, all: values.all === true }),
  check: ({ outside, values }) => check(outside, { base: values.base ?? null, full: values.full === true, graph: values.graph === true }),
  init: ({ outside, rest }) => init(outside, rest),
  doctor: ({ outside }) => doctor(outside),
  overrule: ({ outside, rest: [where = '', who = '', words = ''] }) => overrule(outside, { where, who, words }),
  prime: ({ outside }) => prime(outside),
};

// Where the graph lies: the root of the product, and the folder of the graph when it is elsewhere. Null when there is none.
function place(name: string, given: string | undefined): { root: string; scope: string | null } | null {
  const scope = given === undefined ? null : resolve(given);
  const root = findRoot(process.cwd(), scope === null && name !== 'init' ? '.whycheck' : '.git');
  return root === null || (scope !== null && name !== 'init' && !existsSync(scope)) ? null : { root, scope };
}

async function run(args: string[]): Promise<Answer> {
  const { values, positionals: [name = '', ...rest] } = readArguments(args);
  if (name === 'docs') return docs(readFileSync(new URL('../design/commands.md', import.meta.url), 'utf8'), rest.join(' '));
  const command = COMMANDS[name];
  if (command === undefined) return { text: `${name === '' ? '' : `whycheck: there is no command ${name}\n\n`}${USAGE}`, exit: 2 };
  const found = place(name, values.scope || process.env.WHYCHECK_SCOPE || undefined);
  if (found !== null) return command({ outside: openOutside(found.root, found.scope, values['no-models'] === true), rest, values });
  if (name === 'prime' || (name === 'clash' && values.message === true)) return { text: '', exit: 0 };
  if (name === 'init') throw new Stopped({ kind: 'whycheck', where: process.cwd(), why: 'there is no git repository here', next: 'git init' });
  throw new Stopped({ kind: 'whycheck', where: process.cwd(), why: 'there is no graph here', next: 'whycheck init' });
}

async function main(): Promise<void> {
  try {
    const { text, exit } = await run(process.argv.slice(2));
    process.stdout.write(text);
    process.exitCode = exit;
  } catch (error) {
    const known = error instanceof Stopped ? error.fault : { kind: 'whycheck', where: 'itself', why: error instanceof Error ? error.message : String(error), next: 'whycheck without arguments prints the commands' };
    process.stderr.write(faultText(known));
    process.exitCode = 2;
  }
}

await main();
