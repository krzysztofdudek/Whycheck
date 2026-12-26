#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { systemClock } from './adapters/clock/clock.ts';
import { findRoot, openDisk } from './adapters/disk/disk.ts';
import { openGit } from './adapters/git/git.ts';
import { openClaude } from './adapters/models/claude.ts';
import { openNames } from './adapters/names/names.ts';
import { openProduct } from './adapters/product/product.ts';
import { agree } from './commands/agree.ts';
import { check } from './commands/check.ts';
import { clash } from './commands/clash.ts';
import { diff } from './commands/diff.ts';
import { examples } from './commands/examples.ts';
import { explain } from './commands/explain.ts';
import { prime } from './commands/prime.ts';
import type { Answer } from './core/report/fault.ts';
import { Stopped, faultText } from './core/report/fault.ts';
import type { Outside } from './ports/outside.ts';

const USAGE = `whycheck clash "<words>"                          what somebody's words would cause
whycheck explain <sentence or place>              up to the words, down to the code
whycheck examples [<area>...]                     new examples from three independent builds
whycheck agree "<who>" "<words>" <sentence>...    a person's yes to what the agent chose
whycheck diff [--base <ref>] [--all]              what comes out differently
whycheck check [--base <ref>] [--full]            is the product what was agreed
whycheck prime                                    how an agent works here
`;

const OPTIONS = { base: { type: 'string' }, full: { type: 'boolean' }, all: { type: 'boolean' }, talk: { type: 'string' }, message: { type: 'boolean' } } as const;

function openOutside(root: string): Outside {
  return { files: openDisk(root), git: openGit(root), models: openClaude(), product: openProduct(root), names: openNames(), clock: systemClock };
}

interface Asked {
  outside: Outside;
  rest: string[];
  values: { base?: string; full?: boolean; all?: boolean; talk?: string; message?: boolean };
}

const COMMANDS: Readonly<Record<string, (asked: Asked) => Promise<Answer>>> = {
  clash: ({ outside, rest, values }) => clash(outside, { words: rest.join(' ') || readFileSync(0, 'utf8'), talk: values.talk === undefined ? '' : readFileSync(values.talk, 'utf8'), message: values.message === true }),
  explain: ({ outside, rest }) => explain(outside, rest.join(' ')),
  examples: ({ outside, rest }) => examples(outside, rest),
  agree: ({ outside, rest: [who = '', words = '', ...names] }) => agree(outside, { who, words, names }),
  diff: ({ outside, values }) => diff(outside, { base: values.base ?? null, all: values.all === true }),
  check: ({ outside, values }) => check(outside, { base: values.base ?? null, full: values.full === true }),
  prime: ({ outside }) => prime(outside),
};

async function run(args: string[]): Promise<Answer> {
  const { values, positionals: [name = '', ...rest] } = parseArgs({ args, options: OPTIONS, allowPositionals: true });
  const command = COMMANDS[name];
  if (command === undefined) return { text: `${name === '' ? '' : `whycheck: there is no command ${name}\n\n`}${USAGE}`, exit: 2 };
  const root = findRoot(process.cwd());
  if (root !== null) return command({ outside: openOutside(root), rest, values });
  if (name === 'prime' || values.message === true) return { text: '', exit: 0 };
  throw new Stopped({ kind: 'whycheck', where: process.cwd(), why: 'there is no .whycheck/ here or above', next: 'make .whycheck/config.yaml with covers, and write the first sentence' });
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
