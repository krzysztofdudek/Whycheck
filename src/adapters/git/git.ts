import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, statSync, symlinkSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { Stopped } from '../../core/report/fault.ts';
import type { Git } from '../../ports/git.ts';
import type { Real } from '../disk/disk.ts';

const run = promisify(execFile);
const MAIN = ['origin/HEAD', 'origin/main', 'origin/master', 'main', 'master', 'origin/develop', 'develop', 'origin/trunk', 'trunk'];

type Run = (...args: string[]) => Promise<string>;

// A file that git does not know yet is new as a whole.
async function diffOf(root: string, git: Run, from: string | null, path: string): Promise<string> {
  const known = from !== null && (await git('ls-files', '--', path)) !== '';
  if (!known) return (await readFile(join(root, path), 'utf8')).replaceAll('\r\n', '\n').split('\n').map((line) => `+${line}`).join('\n');
  const text = await git('diff', '--no-color', '--no-ext-diff', '-M', '-U12', from, '--', path);
  // The head of a diff names hashes that differ from clone to clone, and the numbers of lines move with every change above.
  const start = text.indexOf('\n@@');
  return start === -1 ? '' : text.slice(start + 1).split('\n').map((line) => line.replace(/^@@.*@@.*/, '@@')).join('\n');
}

function openHooks(root: string, git: Run): Pick<Git, 'commitHook' | 'setCommitHook'> {
  const place = async (): Promise<string> => (await git('rev-parse', '--git-path', 'hooks/pre-commit')).trim();
  return {
    commitHook: async () => {
      const path = await place();
      const file = resolve(root, path);
      return { path, text: existsSync(file) ? await readFile(file, 'utf8') : null };
    },
    setCommitHook: async (text) => {
      const file = resolve(root, await place());
      mkdirSync(dirname(file), { recursive: true });
      await writeFile(file, text, { mode: 0o755 });
    },
  };
}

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
    const head = (await maybe('rev-parse', 'HEAD'))?.trim() ?? null;
    // Compared with its own last commit, a branch from elsewhere would always look unchanged.
    if (head !== null && ((await git('remote')).trim() !== '' || (await git('rev-parse', '--is-shallow-repository')).trim() === 'true')) throw new Stopped({ kind: 'git', where: 'the base', why: 'no main branch is known here, so there is nothing to compare with', next: 'name it: --base <branch or commit>; in CI fetch it first, with fetch-depth: 0' });
    return head;
  };
  return {
    base,
    changed: async (from) => [...new Set([...lines(await git('diff', '--name-only', '--no-renames', '--relative', '-z', from)), ...lines(await git('ls-files', '-o', '--exclude-standard', '-z'))])],
    tracked: async () => lines(await git('ls-files', '-co', '--exclude-standard', '--deduplicate', '-z')).filter((path) => statSync(join(root, path), { throwIfNoEntry: false })?.isFile() === true),
    diff: async (from, paths) => new Map(await Promise.all(paths.map(async (path) => [path, await diffOf(root, git, from, path)] as const))),
    unstaged: async () => [...lines(await git('diff', '--name-only', '-z')), ...lines(await git('ls-files', '-o', '--exclude-standard', '-z'))],
    ...openHooks(root, git),
    lastTag: async () => (await maybe('describe', '--tags', '--abbrev=0'))?.trim() ?? null,
    listAt: async (from, folder) => lines(await git('ls-tree', '-r', '-z', from, '--', `./${folder}`)).filter((line) => line.split(' ')[1] === 'blob').map((line) => line.slice(line.indexOf('\t') + 1)),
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
