import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Call, Result } from '../../core/examples/example.ts';
import { placeText } from '../../core/places/place.ts';
import { runnerFor } from '../../core/settings/runner-for.ts';
import type { Product } from '../../ports/product.ts';
import type { Real } from '../disk/disk.ts';

const LONGEST = 30_000;
// All a product's code sees of the environment. Windows starts nothing well without SystemRoot.
const SEEN = { PATH: process.env.PATH, ...(process.platform === 'win32' ? { SystemRoot: process.env.SystemRoot } : {}) };
const RUNNER = fileURLToPath(new URL('../../runner/', import.meta.url));

interface Start {
  command: string;
  args: string[];
  shell: boolean;
  mark: string;
}

function startOf(command: string, tops: readonly string[]): Start {
  if (command !== 'node') return { command, args: [], shell: true, mark: '' };
  const mark = `whycheck ${randomUUID()} `;
  return { command: process.execPath, args: ['--permission', ...tops.map((top) => `--allow-fs-read=${join(top, '*')}`), `--allow-fs-read=${RUNNER}*`, join(RUNNER, `run-calls${extname(import.meta.url)}`), mark], shell: false, mark };
}

function resultsIn(said: string, mark: string): Result[] {
  return said.split('\n').filter((line) => line.startsWith(mark) && line.length > mark.length).map((line) => JSON.parse(line.slice(mark.length)) as Result);
}

function runAll(start: Start, root: string, calls: readonly { at: string; args: readonly unknown[] }[]): Promise<(Result | null)[]> {
  return new Promise((done) => {
    const child = spawn(start.command, start.args, { cwd: root, shell: start.shell, timeout: LONGEST, killSignal: 'SIGKILL', stdio: ['pipe', 'pipe', 'ignore'], env: SEEN });
    let said = '';
    child.stdout.on('data', (text) => (said += String(text)));
    child.on('error', () => done(calls.map(() => null)));
    child.on('close', () => {
      const results = resultsIn(said, start.mark);
      done(calls.map((_, index) => results[index] ?? null));
    });
    // A runner that ended early has said what it could, and the rest counts as not run.
    child.stdin.on('error', () => undefined);
    child.stdin.end(calls.map((call) => `${JSON.stringify(call)}\n`).join(''));
  });
}

export function openProduct(real: Real): Product {
  const tops = (): string[] => [...new Set([real('.'), real('.whycheck')].filter((one) => existsSync(one)).map((one) => realpathSync(one)))];
  return {
    run: async (folder, calls, settings) => {
      const root = real(folder === '' ? '.' : folder);
      const results = new Array<Result | null>(calls.length).fill(null);
      const byRunner = Map.groupBy(calls.map((call, index) => ({ call, index })), ({ call }) => runnerFor(call.at.file, settings));
      // The built-in runner gets whole paths, because Whycheck's own files may lie outside the product.
      const whole = ({ at: { file, name } }: Call): string => placeText({ file: file.startsWith('.whycheck/') ? realpathSync(real(file)) : join(realpathSync(root), file), name });
      await Promise.all([...byRunner].map(async ([command, group]) => {
        if (command === null) return;
        const given = group.map(({ call }) => ({ at: command === 'node' ? whole(call) : placeText(call.at), args: call.args }));
        const said = await runAll(startOf(command, tops()), root, given);
        group.forEach(({ index }, at) => (results[index] = said[at] ?? null));
      }));
      return results;
    },
  };
}
