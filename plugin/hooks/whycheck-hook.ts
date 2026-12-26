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

function whycheck(args: string[], cwd: string, input = ''): { said: string; failed: boolean } {
  const [command = '', ...first] = program();
  const { stdout, stderr, status } = spawnSync(command, [...first, ...args], { cwd, input, encoding: 'utf8', maxBuffer: 1 << 26 });
  return { said: `${stdout ?? ''}${stderr ?? ''}`, failed: status !== 0 };
}

interface Turn {
  who: 'Person' | 'Agent';
  text: string;
}

function turnOf(line: string): Turn[] {
  try {
    const { type, message, isMeta } = JSON.parse(line) as { type?: string; message?: { content?: unknown }; isMeta?: boolean };
    // The harness writes texts of its own under the name of the person, and marks them.
    if ((type !== 'user' && type !== 'assistant') || isMeta === true) return [];
    const content = message?.content;
    const parts = typeof content === 'string' ? [content] : Array.isArray(content) ? (content as { type?: string; text?: string }[]).filter((part) => part.type === 'text').map((part) => part.text ?? '') : [];
    const text = parts.join('\n').trim();
    return text === '' ? [] : [{ who: type === 'user' ? 'Person' : 'Agent', text }];
  } catch {
    // A session that was killed leaves half a line behind.
    return [];
  }
}

// The last messages. What one of the two wrote in several pieces is one message.
function talkIn(path: string | undefined): string {
  if (path === undefined || !existsSync(path)) return '';
  const turns: Turn[] = [];
  for (const turn of readFileSync(path, 'utf8').split('\n').filter((line) => line !== '').flatMap(turnOf)) {
    const last = turns.at(-1);
    if (last?.who === turn.who) last.text = `${last.text}\n${turn.text}`;
    else turns.push(turn);
  }
  return turns.slice(-LAST).map(({ who, text }) => `${who}: ${text.length > MOST ? `${text.slice(0, MOST / 3)} … ${text.slice(-(MOST * 2) / 3)}` : text}`).join('\n\n');
}

function onMessage({ cwd = process.cwd(), prompt = '', transcript_path: transcript }: Given): string {
  if (prompt.trim() === '' || prompt.startsWith('/')) return '';
  const folder = mkdtempSync(join(tmpdir(), 'whycheck-talk-'));
  try {
    writeFileSync(join(folder, 'talk.txt'), talkIn(transcript));
    const { said, failed } = whycheck(['clash', '--message', '--talk', join(folder, 'talk.txt')], cwd, prompt);
    if (failed) return `Whycheck could NOT hold these words against the graph. Tell the person that you do not know what they would cause, and change nothing.\n${said}`;
    return said === '' ? '' : `Whycheck held these words against the graph:\n${said}`;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function onStart({ cwd = process.cwd() }: Given): string {
  return whycheck(['prime'], cwd).said;
}

// Whycheck asks its models through the same harness, and those questions are no messages of a person.
if (process.env.WHYCHECK_INSIDE === undefined) {
  const given = JSON.parse(readFileSync(0, 'utf8')) as Given;
  process.stdout.write(process.argv[2] === 'message' ? onMessage(given) : onStart(given));
}
