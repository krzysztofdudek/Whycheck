import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const LAST = 8;
const MOST = 1500;

interface Given {
  cwd?: string;
  prompt?: string;
  transcript_path?: string | null;
  sessionId?: string;
  // Cursor, which runs the hooks of the plugin for Claude Code, names the folder so.
  workspace_roots?: string[];
}

// The program of a release, or that of this repository.
const PROGRAM = ['../program/src/cli.ts', '../../src/cli.ts'].map((path) => join(import.meta.dirname, path)).find((path) => existsSync(path)) ?? '';

function whycheck(args: string[], cwd: string, input = ''): { said: string; failed: boolean } {
  const { stdout, stderr, status } = spawnSync(process.execPath, [PROGRAM, ...args], { cwd, input, encoding: 'utf8', maxBuffer: 1 << 26 });
  return { said: `${stdout ?? ''}${stderr ?? ''}`, failed: status !== 0 };
}

interface Turn {
  who: 'Person' | 'Agent';
  text: string;
}

interface Line {
  type?: string;
  isMeta?: boolean;
  isCompactSummary?: boolean;
  message?: { content?: unknown };
  payload?: { type?: string; role?: string; content?: unknown };
  data?: { content?: unknown };
}

const WHO: Readonly<Record<string, Turn['who']>> = { user: 'Person', assistant: 'Agent', 'user.message': 'Person', 'assistant.message': 'Agent' };

// Harnesses put the rules of the repository, the state of the machine and the output of their commands under the name of the person.
const NOT_SAID = /^(?:# AGENTS\.md instructions|<[a-z][a-z_-]+>|\[Request interrupted by user)/;

function textIn(content: unknown, who: Turn['who']): string {
  const parts = typeof content === 'string' ? [{ type: 'text', text: content }] : Array.isArray(content) ? (content as { type?: string; text?: string }[]) : [];
  const texts = parts.filter(({ type }) => type === 'text' || type === 'input_text' || type === 'output_text').map(({ text }) => text?.trim() ?? '');
  // An editor lays a block of its own beside the words that were typed, so each is judged alone.
  return texts.filter((text) => text !== '' && !(who === 'Person' && NOT_SAID.test(text))).join('\n');
}

// Claude Code writes message, Codex payload, and Copilot data.
function turnOf(line: string): Turn[] {
  try {
    const { type = '', isMeta, isCompactSummary, message, payload, data } = JSON.parse(line) as Line;
    const codex = type === 'response_item' && payload?.type === 'message';
    const who = WHO[(codex ? payload.role : type) ?? ''];
    // Claude Code marks some of the texts it writes under the name of the person.
    if (who === undefined || isMeta === true || isCompactSummary === true) return [];
    const text = textIn((codex ? payload : (message ?? data))?.content, who);
    return text === '' ? [] : [{ who, text }];
  } catch {
    // A session that was killed leaves half a line behind.
    return [];
  }
}

// Copilot names the session and not the file.
function transcriptOf({ transcript_path: path, sessionId }: Given): string | undefined {
  if (path !== undefined || sessionId === undefined) return path ?? undefined;
  return join(process.env.COPILOT_HOME ?? join(homedir(), '.copilot'), 'session-state', sessionId, 'events.jsonl');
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

function folderOf({ cwd, workspace_roots: roots }: Given): string {
  return cwd ?? roots?.[0] ?? process.cwd();
}

function onMessage(given: Given): string {
  const { prompt = '' } = given;
  if (prompt.trim() === '' || prompt.startsWith('/')) return '';
  const folder = mkdtempSync(join(tmpdir(), 'whycheck-talk-'));
  try {
    writeFileSync(join(folder, 'talk.txt'), talkIn(transcriptOf(given)));
    const { said, failed } = whycheck(['clash', '--message', '--talk', join(folder, 'talk.txt')], folderOf(given), prompt);
    if (failed) return `Whycheck could NOT hold these words against the graph. Tell the person that you do not know what they would cause, and change nothing.\n${said}`;
    return said === '' ? '' : `Whycheck held these words against the graph:\n${said}`;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function onStart(given: Given): string {
  return whycheck(['prime'], folderOf(given)).said;
}

// Whycheck asks its models through the same harness, and those questions are no messages of a person.
if (process.env.WHYCHECK_INSIDE === undefined) {
  const given = JSON.parse(readFileSync(0, 'utf8')) as Given;
  const [, , event, host] = process.argv;
  const text = event === 'message' ? onMessage(given) : onStart(given);
  const added = { hookEventName: event === 'message' ? 'UserPromptSubmit' : 'SessionStart', additionalContext: text };
  if (text !== '') process.stdout.write(JSON.stringify(host === 'copilot' ? { additionalContext: text } : { hookSpecificOutput: added }));
}
