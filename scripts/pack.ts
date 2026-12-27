// Makes dist/plugin/: the plugin with the program and its packages inside, so that nothing is installed from npm.
import { chmodSync, cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { GRAMMARS } from '../src/adapters/names/tree.ts';

const OUT = 'dist/plugin';
const PACKAGES = ['yaml', 'web-tree-sitter', '@chrisdudek/runes'];
const wanted = new Set(Object.values(GRAMMARS).map((grammar) => `tree-sitter-${grammar}.wasm`));

function belongs(path: string): boolean {
  if (/grammars\/built\/./.test(path)) return wanted.has(basename(path));
  return !/\/(?:debug|docs|skills|patches)(?:\/|$)|\.map$/.test(path);
}

rmSync(OUT, { recursive: true, force: true });
cpSync('plugin', OUT, { recursive: true });
cpSync('src', join(OUT, 'program/src'), { recursive: true });
mkdirSync(join(OUT, 'program/design'), { recursive: true });
cpSync('design/commands.md', join(OUT, 'program/design/commands.md'));
cpSync('package.json', join(OUT, 'program/package.json'));
for (const name of PACKAGES) cpSync(join('node_modules', name), join(OUT, 'program/node_modules', name), { recursive: true, filter: belongs });
mkdirSync(join(OUT, 'bin'), { recursive: true });
writeFileSync(join(OUT, 'bin/whycheck'), '#!/bin/sh\nexec node "$(dirname "$(readlink -f "$0")")/../program/src/cli.ts" "$@"\n');
writeFileSync(join(OUT, 'bin/whycheck.cmd'), '@node "%~dp0..\\program\\src\\cli.ts" %*\r\n');
chmodSync(join(OUT, 'bin/whycheck'), 0o755);
