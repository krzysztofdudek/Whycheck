import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import tokens from './tokens.json' with { type: 'json' };

export { tokens };

export const REPOSITORY = fileURLToPath(new URL('../../', import.meta.url));
export const manifest: { name: string; version: string; license: string; author: string; description: string } = JSON.parse(readFileSync(join(REPOSITORY, 'package.json'), 'utf8'));

export const GITHUB = 'https://github.com/krzysztofdudek/Whycheck';
export const NPM = 'https://www.npmjs.com/package/whycheck';
// The sibling of this page on the same site.
export const LAWCHECK = 'https://chrisdudek.com/toolbox/lawcheck';
