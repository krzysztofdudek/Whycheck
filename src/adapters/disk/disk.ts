import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Files } from '../../ports/files.ts';

export type Real = (path: string) => string;

export function findRoot(from: string, mark: string): string | null {
  for (let at = from; ; at = dirname(at)) {
    if (existsSync(join(at, mark))) return at;
    if (dirname(at) === at) return null;
  }
}

// Where a path from the root lies on the disk. The graph may lie elsewhere, in the folder named by scope.
export function realPaths(root: string, scope: string | null): Real {
  return (path) => (scope !== null && /^\.whycheck(?:\/|$)/.test(path) ? join(scope, path.slice('.whycheck'.length)) : join(root, path));
}

function replace(target: string, text: string): void {
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(`${target}.${process.pid}.tmp`, text);
  renameSync(`${target}.${process.pid}.tmp`, target);
}

export function openDisk(real: Real): Files {
  const ignored = real('.whycheck/.local/.gitignore');
  if (!existsSync(ignored)) replace(ignored, '*\n');
  return {
    // git on Windows may end lines its own way, and the hash of a sentence is the same on every machine.
    read: (path) => (existsSync(real(path)) && statSync(real(path)).isFile() ? readFileSync(real(path), 'utf8').replaceAll('\r\n', '\n') : null),
    list: (folder) => (existsSync(real(folder)) ? readdirSync(real(folder)).sort() : []),
    write: (path, text) => replace(real(path), text),
  };
}
