import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Files } from '../../ports/files.ts';

export function findRoot(from: string): string | null {
  for (let at = from; ; at = dirname(at)) {
    if (existsSync(join(at, '.whycheck'))) return at;
    if (dirname(at) === at) return null;
  }
}

export function openDisk(root: string): Files {
  const local = join(root, '.whycheck', '.local');
  if (!existsSync(join(local, '.gitignore'))) {
    mkdirSync(local, { recursive: true });
    writeFileSync(join(local, '.gitignore'), '*\n');
  }
  return {
    read: (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : null),
    list: (folder) => (existsSync(join(root, folder)) ? readdirSync(join(root, folder)).sort() : []),
    write: (path, text) => {
      const target = join(root, path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(`${target}.${process.pid}.tmp`, text);
      renameSync(`${target}.${process.pid}.tmp`, target);
    },
  };
}
