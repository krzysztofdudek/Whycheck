import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const LAST = 8;
const MOST = 1500;

interface Given {
  cwd?: string;
  prompt?: string;
  transcript_path?: string;
}

// The program of a release, that of this repository, or the one installed.
function program(): string[] {
  const own = ['../program/src/cli.ts', '../../src/cli.ts'].map((path) => join(import.meta.dirname, path)).find((path) => existsSync(path));
  return own === undefined ? ['whycheck'] : [process.execPath, own];
}

function whycheck(args: string[], cwd: string, input = ''): string {
  const [command = '', ...first] = program();
  const { stdout, stderr } = spawnSync(command, [...first, ...args], { cwd, input, encoding: 'utf8', maxBuffer: 1 << 26 });
  return `${stdout ?? ''}${stderr ?? ''}`;
}

function textOf(line: string): string {
  const { type, message } = JSON.parse(line) as { type?: string; message?: { content?: unknown } };
  if (type !== 'user' && type !== 'assistant') return '';
  const content = message?.content;
  const parts = typeof content === 'string' ? [content] : Array.isArray(content) ? (content as { type?: string; text?: string }[]).filter((part) => part.type === 'text').map((part) => part.text ?? '') : [];
  const text = parts.join('\n').trim();
  return text === '' ? '' : `${type === 'user' ? 'Person' : 'Agent'}: ${text.slice(0, MOST)}`;
}

function talkIn(path: string | undefined): string {
  if (path === undefined || !existsSync(path)) return '';
  return readFileSync(path, 'utf8').split('\n').filter((line) => line !== '').map(textOf).filter((text) => text !== '').slice(-LAST).join('\n\n');
}

function onMessage({ cwd = process.cwd(), prompt = '', transcript_path: transcript }: Given): string {
  if (prompt.trim() === '' || prompt.startsWith('/')) return '';
  const folder = mkdtempSync(join(tmpdir(), 'whycheck-talk-'));
  try {
    writeFileSync(join(folder, 'talk.txt'), talkIn(transcript));
    const said = whycheck(['clash', '--message', '--talk', join(folder, 'talk.txt')], cwd, prompt);
    return said === '' ? '' : `Whycheck held these words against the graph:\n${said}`;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function onStart({ cwd = process.cwd() }: Given): string {
  return whycheck(['prime'], cwd);
}

// Whycheck asks its models through the same harness, and those questions are no messages of a person.
if (process.env.WHYCHECK_INSIDE === undefined) {
  const given = JSON.parse(readFileSync(0, 'utf8')) as Given;
  process.stdout.write(process.argv[2] === 'message' ? onMessage(given) : onStart(given));
}
