import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Env } from '../processes/find-program.ts';
import { findProgram } from '../processes/find-program.ts';
import { endProgram, startProgram } from '../processes/start-program.ts';
import type { Kind } from './programs.ts';
import { PROGRAMS } from './programs.ts';
import type { Asked, Own, Provider } from './provider.ts';

interface Run {
  program: string;
  args: readonly string[];
  input: string;
  folder: string;
  env: Env;
  limit: number;
}

type Said = { said: string; wrong: string } | { failure: string };

function lastLine(text: string): string {
  return text.split('\n').map((line) => line.trim()).filter((line) => line !== '').at(-1) ?? 'it said nothing';
}

function run({ program, args, input, folder, env, limit }: Run): Promise<Said> {
  return new Promise((done) => {
    const child = startProgram(program, args, { cwd: folder, env, stdio: ['pipe', 'pipe', 'pipe'] });
    const [out, wrong]: Buffer[][] = [[], []];
    const late = setTimeout(() => {
      done({ failure: 'no answer in time' });
      endProgram(child, env);
    }, limit);
    child.stdout?.on('data', (piece: Buffer) => out?.push(piece));
    child.stderr?.on('data', (piece: Buffer) => wrong?.push(piece));
    child.on('error', (error) => {
      clearTimeout(late);
      done({ failure: error.message });
    });
    child.on('close', (code) => {
      clearTimeout(late);
      const ended = { said: String(Buffer.concat(out ?? [])), wrong: String(Buffer.concat(wrong ?? [])) };
      done(code === 0 ? ended : { failure: lastLine(`${ended.said}\n${ended.wrong}`) });
    });
    child.stdin?.on('error', () => undefined);
    child.stdin?.end(input);
  });
}

// A program gets the variables of its own sign-in, and no key of another.
export function environmentOf(kind: Kind, env: Env, own: Own): Env {
  const hidden = new Set([own.endpoint, own.key, ...own.hidden, ...Object.values(PROGRAMS).flatMap(({ signIn }) => signIn)].filter((name) => !kind.signIn.includes(name)));
  return Object.fromEntries(Object.entries(env).filter(([name]) => !hidden.has(process.platform === 'win32' ? name.toUpperCase() : name)));
}

async function inFolder<Result>(work: (folder: string) => Promise<Result>): Promise<Result> {
  const folder = mkdtempSync(join(tmpdir(), 'model-'));
  try {
    return await work(folder);
  } finally {
    // Windows holds the folder of a program for a moment after its end.
    rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  }
}

export function openProgram(kind: Kind, whole: Env, own: Own): Provider {
  const env = environmentOf(kind, whole, own);
  let servers: Promise<string[]> | undefined;
  const listed = async (program: string, limit: number): Promise<string[]> => {
    if (kind.servers === undefined) return [];
    const { args, read } = kind.servers;
    const list = await inFolder((folder) => run({ program, args, input: '', folder, env, limit }));
    if ('failure' in list) throw new Error(`its MCP servers could not be listed: ${list.failure}`);
    return read(list.said);
  };
  return {
    keys: kind.signIn.map((name) => env[name] ?? '').filter((key) => key !== ''),
    ask: async (question, limit): Promise<Asked> => {
      const program = findProgram(kind.name, env);
      if (program === null) return { failure: `the program ${kind.name} is not on PATH`, then: 'final' };
      try {
        const off = await (servers ??= listed(program, limit));
        const ended = await inFolder((folder) => {
          for (const [name, text] of Object.entries(kind.files?.(question) ?? {})) writeFileSync(join(folder, name), text);
          return run({ program, args: kind.args(question, folder, off), input: kind.input(question), folder, env, limit });
        });
        if ('failure' in ended) return { failure: `${kind.name}: ${ended.failure}` };
        const answer = kind.read(ended.said);
        return answer === null ? { failure: `${kind.name}: ${lastLine(`${ended.said}\n${ended.wrong}`)}` } : { answer };
      } catch (error) {
        return { failure: `${kind.name}: ${error instanceof Error ? error.message : String(error)}`, then: 'final' };
      }
    },
  };
}
