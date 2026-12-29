// The gate of a release, run by .github/workflows/release.yml on the tagged commit: node scripts/release.ts
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export interface Release {
  tag: string;
  version: string;
  changelog: string;
  onMain: boolean;
}

function partOf(changelog: string, version: string): string {
  const [, ...parts] = changelog.replaceAll('\r\n', '\n').split(/^## /m);
  const own = parts.find((part) => part.startsWith(`${version} (`));
  return own === undefined ? '' : own.slice(own.indexOf('\n') + 1).trim();
}

export function releaseNotes({ tag, version, changelog, onMain }: Release): string {
  if (tag !== `v${version}`) throw new Error(`the tag ${tag} is not v${version}, the version in package.json`);
  if (!onMain) throw new Error(`the commit of ${tag} is not on origin/main`);
  const notes = partOf(changelog, version);
  if (notes === '') throw new Error(`CHANGELOG.md has no part for ${version}`);
  return `${notes}\n`;
}

function main(): void {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
  const onMain = spawnSync('git', ['merge-base', '--is-ancestor', 'HEAD', 'origin/main'], { stdio: 'inherit' }).status === 0;
  const notes = releaseNotes({ tag: process.env.TAG ?? '', version, changelog: readFileSync('CHANGELOG.md', 'utf8'), onMain });
  mkdirSync('release', { recursive: true });
  writeFileSync('release/notes.md', notes);
  if (process.env.GITHUB_OUTPUT !== undefined) appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
