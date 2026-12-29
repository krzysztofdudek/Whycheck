#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { systemClock } from './adapters/clock/clock.ts';
import { findRoot, openDisk, realPaths } from './adapters/disk/disk.ts';
import { openGit } from './adapters/git/git.ts';
import { openQuestions } from './adapters/models/questions.ts';
import { openNames } from './adapters/names/names.ts';
import { openProduct } from './adapters/product/product.ts';
import { openSieve } from './adapters/sieve/decisions.ts';
import { add } from './commands/add.ts';
import { again } from './commands/again.ts';
import { agree } from './commands/agree.ts';
import { check } from './commands/check.ts';
import { diff } from './commands/diff.ts';
import { docs } from './commands/docs.ts';
import { doctor } from './commands/doctor.ts';
import { ended } from './commands/ended.ts';
import { explain } from './commands/explain.ts';
import { hook } from './commands/hook.ts';
import { init } from './commands/init.ts';
import { open } from './commands/open.ts';
import { overrule } from './commands/overrule.ts';
import { owner } from './commands/owner.ts';
import { onMessage, prime } from './commands/prime.ts';
import { review } from './commands/review.ts';
import { say } from './commands/say.ts';
import { accept, stories } from './commands/stories.ts';
import { withQuestions } from './commands/with-questions.ts';
import { readSettings } from './core/settings/settings.ts';
import type { Answer } from './core/report/fault.ts';
import { Stopped, faultText } from './core/report/fault.ts';
import type { Outside } from './ports/outside.ts';

const USAGE = `When somebody speaks
  whycheck add "<who>" "<matter>" --where "<where>" [--answers "<what they were shown>"]
                                                        keeps words from standard input as a source
  whycheck agree "<who>" "<words>" <sentence>... --answers "<what they were shown>"
                                                        their yes to what the agent chose
  whycheck stories <area>                               how it works in life, to show them
  whycheck accept <set> "<who>" "<words>" [--shown 2,5,7] [--except 2,5]
  whycheck owner                                        what waits for a person, as JSON
  whycheck say <sentence> "<who>" "<words>"             their answer to a question
  whycheck overrule <place> "<who>" "<words>"           a finding of a model that is none

When you write
  whycheck explain <sentence or place>                  up to the words, down to the code
  whycheck open [<area>]                                what waits
  whycheck diff [--base <ref>] [--all]                  what comes out differently
  whycheck check [--base <ref>] [--graph] [--full]      is the change what was agreed? Fast, for every change
  whycheck again <area>                                 one more independent version, when the first is wrong
  whycheck review [--base <ref>] [--full]               what no run shows, too. Before a release, and when asked
  whycheck hook                                         a commit has to pass check from now on

  whycheck init [<files>...]    whycheck doctor    whycheck docs [<topic>]    whycheck prime
  whycheck --version            whycheck --help

With --scope <folder>, or WHYCHECK_SCOPE, the graph lies in that folder and not in the repository.
`;

const OPTIONS = {
  base: { type: 'string' }, full: { type: 'boolean' }, graph: { type: 'boolean' }, all: { type: 'boolean' },
  message: { type: 'boolean' }, commit: { type: 'boolean' }, where: { type: 'string' }, answers: { type: 'string' }, except: { type: 'string' }, shown: { type: 'string' }, scope: { type: 'string' },
  version: { type: 'boolean' }, help: { type: 'boolean' },
} as const;

const EVERYWHERE = ['scope', 'version', 'help'];

// What each command takes besides what every command takes.
const TAKES: Readonly<Record<string, readonly string[]>> = {
  add: ['where', 'answers'], agree: ['answers'], accept: ['except', 'shown'], diff: ['base', 'all'], check: ['base', 'full', 'graph', 'commit'], review: ['base', 'full'], prime: ['message'],
};

function openOutside(root: string, scope: string | null): Outside {
  const real = realPaths(root, scope);
  const files = openDisk(real);
  return {
    files,
    git: openGit(root, real, '.whycheck/.local/base'),
    graphGit: scope === null ? null : openGit(scope, real, '.whycheck/.local/graph'),
    models: openQuestions(files, scope === null ? (path) => path : real),
    sieve: openSieve(() => readSettings(files.read('.whycheck/config.yaml')).decisions.provider, process.env),
    product: openProduct(real),
    names: openNames(),
    clock: systemClock,
  };
}

const readArguments = (args: string[]) => parseArgs({ args, options: OPTIONS, allowPositionals: true });

interface Asked {
  outside: Outside;
  scope: string | null;
  rest: string[];
  values: ReturnType<typeof readArguments>['values'];
}

function ofPackage(path: string): string {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
}

// The arguments are read loosely first, so that an option nobody takes stops the command by its name, before anything is done.
function refuseUnknownOptions(args: string[]): void {
  const { tokens, positionals: [name = ''] } = parseArgs({ args, options: OPTIONS, allowPositionals: true, strict: false, tokens: true });
  const isCommand = name === 'docs' || Object.hasOwn(COMMANDS, name);
  // With a command nobody knows, the command is what is wrong, unless nobody knows the option either.
  const own = isCommand ? (TAKES[name] ?? []) : name === '' ? [] : Object.keys(OPTIONS);
  const taken = [...own, ...EVERYWHERE];
  const unknown = tokens.find((token) => token.kind === 'option' && !taken.includes(token.name));
  if (unknown === undefined || unknown.kind !== 'option') return;
  const command = isCommand ? name : 'whycheck';
  throw new Stopped({ kind: command, where: unknown.rawName, why: `${command} has no option ${unknown.rawName}`, next: `leave it out; ${command} takes ${taken.map((one) => `--${one}`).join(', ')}` });
}

function input(): string {
  return readFileSync(0, 'utf8');
}

const COMMANDS: Readonly<Record<string, (asked: Asked) => Promise<Answer>>> = {
  add: ({ outside, rest: [who = '', matter = ''], values }) => add(outside, { who, matter, where: values.where ?? '', answers: values.answers ?? '', words: input() }),
  agree: ({ outside, rest: [who = '', words = '', ...names], values }) => agree(outside, { who, words, answers: values.answers ?? '', names }),
  stories: ({ outside, rest }) => stories(outside, rest.join(' ')),
  accept: ({ outside, rest: [set = '', who = '', words = ''], values }) => accept(outside, { set, who, words, except: values.except ?? null, shown: values.shown ?? null }),
  owner: ({ outside }) => owner(outside),
  say: ({ outside, rest: [sentence = '', who = '', words = ''] }) => say(outside, { sentence, who, words }),
  explain: ({ outside, rest }) => explain(outside, rest.join(' ')),
  open: ({ outside, rest }) => open(outside, rest.join(' ') || null),
  diff: ({ outside, values }) => diff(outside, { base: values.base ?? null, all: values.all === true }),
  check: ({ outside, values }) => check(outside, { base: values.base ?? null, full: values.full === true, graph: values.graph === true, commit: values.commit === true }),
  review: ({ outside, values }) => review(outside, { base: values.base ?? null, full: values.full === true }),
  again: ({ outside, rest }) => again(outside, rest.join(' ')),
  hook: ({ outside, scope }) => hook(outside, scope),
  init: ({ outside, rest }) => init(outside, rest),
  doctor: ({ outside }) => doctor(outside),
  ended: ({ outside }) => ended(outside, input()),
  overrule: ({ outside, rest: [where = '', who = '', words = ''] }) => overrule(outside, { where, who, words }),
  prime: ({ outside, values }) => (values.message === true ? onMessage(outside) : prime(outside)),
};

// Where the graph lies: the root of the product, and the folder of the graph when it is elsewhere. Null when there is none.
function place(name: string, given: string | undefined): { root: string; scope: string | null } | null {
  const scope = given === undefined ? null : resolve(given);
  const root = findRoot(process.cwd(), scope === null && name !== 'init' ? '.whycheck' : '.git');
  return root === null || (scope !== null && name !== 'init' && !existsSync(scope)) ? null : { root, scope };
}

async function run(args: string[]): Promise<Answer> {
  refuseUnknownOptions(args);
  const { values, positionals: [name = '', ...rest] } = readArguments(args);
  if (values.help === true) return { text: USAGE, exit: 0 };
  if (values.version === true) return { text: `${(JSON.parse(ofPackage('package.json')) as { version: string }).version}\n`, exit: 0 };
  if (name === 'docs') return docs((file) => ofPackage(`docs/${file}`), rest.join(' '));
  const command = COMMANDS[name];
  if (command === undefined) return { text: `${name === '' ? '' : `whycheck: there is no command ${name}\n\n`}${USAGE}`, exit: 2 };
  const found = place(name, values.scope || process.env.WHYCHECK_SCOPE || undefined);
  if (found !== null) {
    const outside = openOutside(found.root, found.scope);
    return withQuestions(outside.models, () => command({ outside, scope: found.scope, rest, values }));
  }
  if (name === 'prime' || name === 'ended') return { text: '', exit: 0 };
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
