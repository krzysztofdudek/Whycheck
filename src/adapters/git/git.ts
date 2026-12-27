import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync } from 'node:fs';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';
import { Stopped } from '../../core/report/fault.ts';
import type { Git } from '../../ports/git.ts';
import type { Real } from '../disk/disk.ts';

const run = promisify(execFile);
const MAIN = ['origin/HEAD', 'origin/main', 'origin/master', 'main', 'master'];

// root is where git runs, and copies names the folder, among Whycheck's own files, that takes the copies of its commits.
export function openGit(root: string, real: Real, copies: string): Git {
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
      if ((await maybe('rev-parse', '--verify', '-q', main)) !== null && (await git('rev-parse', '--is-shallow-repository')).trim() === 'true') {
        throw new Stopped({ kind: 'git', where: main, why: 'this clone is shallow and does not reach the commit shared with it', next: 'git fetch --unshallow, or fetch-depth: 0 in CI' });
      }
    }
    return (await maybe('rev-parse', 'HEAD'))?.trim() ?? null;
  };
  return {
    base,
    changed: async (from) => [...new Set([...lines(await git('diff', '--name-only', '--no-renames', '--relative', '-z', from)), ...lines(await git('ls-files', '-o', '--exclude-standard', '-z'))])],
    tracked: async () => lines(await git('ls-files', '-co', '--exclude-standard', '--deduplicate', '-z')).filter((path) => existsSync(join(root, path))),
    listAt: async (from, folder) => lines(await git('ls-tree', '-r', '--name-only', '-z', from, '--', `./${folder}`)),
    copyOf: async (from) => {
      const folder = `${copies}/${from}`;
      if (existsSync(real(folder))) return folder;
      mkdirSync(real(copies), { recursive: true });
      const fresh = mkdtempSync(real(`${copies}/.${from}.`));
      await git('archive', '--format=tar', '-o', `${fresh}.tar`, from);
      // Without a drive letter, which GNU tar on Windows takes for the name of another computer.
      await run('tar', ['-xf', `../${basename(fresh)}.tar`], { cwd: fresh });
      rmSync(`${fresh}.tar`);
      // A copy outside the repository does not find the packages of the product by itself.
      if (existsSync(join(root, 'node_modules')) && !fresh.startsWith(root)) symlinkSync(join(root, 'node_modules'), join(fresh, 'node_modules'), 'junction');
      try {
        renameSync(fresh, real(folder));
      } catch (error) {
        // Another run made the same copy meanwhile, and that one is used.
        rmSync(fresh, { recursive: true, force: true });
        if (!existsSync(real(folder))) throw error;
      }
      return folder;
    },
  };
}
