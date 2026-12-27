import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

interface Given {
  cwd?: string;
  prompt?: string;
  // Cursor, which runs the hooks of the plugin for Claude Code, names the folder so.
  workspace_roots?: string[];
}

// The program of a release, or that of this repository.
const PROGRAM = ['../program/src/cli.ts', '../../src/cli.ts'].map((path) => join(import.meta.dirname, path)).find((path) => existsSync(path)) ?? '';

function whycheck(args: string[], { cwd, workspace_roots: roots }: Given): string {
  const { stdout, stderr } = spawnSync(process.execPath, [PROGRAM, ...args], { cwd: cwd ?? roots?.[0] ?? process.cwd(), encoding: 'utf8' });
  return `${stdout ?? ''}${stderr ?? ''}`;
}

function onMessage(given: Given): string {
  const { prompt = '' } = given;
  return prompt.trim() === '' || prompt.startsWith('/') ? '' : whycheck(['prime', '--message'], given);
}

function onStart(given: Given): string {
  return whycheck(['prime'], given);
}

function respond(event: string | undefined, host: string | undefined): void {
  const given = JSON.parse(readFileSync(0, 'utf8')) as Given;
  const text = event === 'message' ? onMessage(given) : onStart(given);
  const added = { hookEventName: event === 'message' ? 'UserPromptSubmit' : 'SessionStart', additionalContext: text };
  if (text !== '') process.stdout.write(JSON.stringify(host === 'copilot' ? { additionalContext: text } : { hookSpecificOutput: added }));
}

respond(process.argv[2], process.argv[3]);
