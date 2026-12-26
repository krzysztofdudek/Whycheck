import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { Stopped } from '../../core/report/fault.ts';
import type { Git } from '../../ports/git.ts';

const run = promisify(execFile);
const MAIN = ['origin/HEAD', 'origin/main', 'origin/master', 'main', 'master'];

export function openGit(root: string): Git {
  const git = async (...args: string[]): Promise<string> => (await run('git', ['-c', 'core.quotePath=false', ...args], { cwd: root, maxBuffer: 1 << 28 })).stdout;
  // git answers a question about a commit that is not there with an error. That there is a repository at all is asked first.
  const maybe = (...args: string[]): Promise<string | null> => git(...args).catch(() => /* no such commit */ null);
  const lines = (text: string): string[] => text.split('\0').filter((line) => line !== '');
  const base = async (ref: string | null): Promise<string | null> => {
    await git('rev-parse', '--git-dir');
    if (ref !== null) {
      const found = await maybe('merge-base', ref, 'HEAD');
      if (found === null) throw new Stopped({ kind: 'git', where: ref, why: 'it shares no commit with this branch', next: 'name another --base' });
      return found.trim();
    }
    for (const main of MAIN) {
      const found = await maybe('merge-base', main, 'HEAD');
      if (found !== null) return found.trim();
    }
    return (await maybe('rev-parse', 'HEAD'))?.trim() ?? null;
  };
  return {
    base,
    changed: async (from) => [...new Set([...lines(await git('diff', '--name-only', '--no-renames', '--relative', '-z', from)), ...lines(await git('ls-files', '-o', '--exclude-standard', '-z'))])],
    tracked: async () => lines(await git('ls-files', '-co', '--exclude-standard', '--deduplicate', '-z')).filter((path) => existsSync(join(root, path))),
    listAt: async (from, folder) => lines(await git('ls-tree', '-r', '--name-only', '-z', from, '--', `./${folder}`)),
    copyOf: async (from) => {
      const folder = `.whycheck/.local/base/${from}`;
      if (existsSync(join(root, folder))) return folder;
      const fresh = join(root, `.whycheck/.local/base/.${from}.${process.pid}`);
      mkdirSync(fresh, { recursive: true });
      await git('archive', '--format=tar', '-o', `${fresh}.tar`, from);
      await run('tar', ['-xf', `${fresh}.tar`, '-C', fresh]);
      rmSync(`${fresh}.tar`);
      renameSync(fresh, join(root, folder));
      return folder;
    },
  };
}
