import type { FileNames, ImportedName } from './names.ts';

function joined(from: string, module: string): string {
  const parts = from.split('/').slice(0, -1);
  for (const part of module.split('/')) {
    if (part === '..') parts.pop();
    else if (part !== '.' && part !== '') parts.push(part);
  }
  return parts.join('/');
}

function sameFile(path: string, wanted: string): boolean {
  const bare = (text: string): string => text.replace(/\.[cm]?[jt]sx?$/, '');
  return path === wanted || bare(path) === bare(wanted) || bare(path) === (wanted === '' ? 'index' : `${wanted}/index`);
}

// Of several files that an alias may mean, the one in the highest folder that also holds the file that uses it, else the first.
function meant(path: string, rest: string, files: readonly FileNames[]): FileNames | undefined {
  const found = files.flatMap((file) => file.path.split('/').flatMap((_, index, parts) => (sameFile(parts.slice(index).join('/'), rest) ? [{ file, folder: parts.slice(0, index).map((part) => `${part}/`).join('') }] : [])));
  const around = found.filter(({ folder }) => path.startsWith(folder)).sort((a, b) => a.folder.length - b.folder.length);
  return (around[0] ?? found[0])?.file;
}

// What an alias of a path begins with. Without it a module that is no path of the product is a package.
const ALIAS = /^(?:[@~#]|\$\w+)\//;

// The file that a module names. Behind an alias, such as @/money, it is the one whose path ends the same.
function fileOf(from: string, path: string, files: readonly FileNames[]): FileNames | undefined {
  if (from.startsWith('.')) return files.find((one) => sameFile(one.path, joined(path, from)));
  const rest = from.replace(ALIAS, '');
  return files.find((one) => sameFile(one.path, from)) ?? (rest === from ? undefined : meant(path, rest, files));
}

// Files of one language, whose names lead to each other where imports are not read.
const KINDS = [/\.(?:c|h|cc|cpp|cxx|hh|hpp|hxx)$/, /\.(?:kt|kts|java)$/, /\.(?:css|scss)$/];

function sameKind(one: string, other: string): boolean {
  const kind = KINDS.find((pattern) => pattern.test(one));
  return kind === undefined ? one.slice(one.lastIndexOf('.')) === other.slice(other.lastIndexOf('.')) : kind.test(other);
}

// The place of an imported name, followed through the files that only hand it on.
function follow({ from, name }: ImportedName, path: string, files: readonly FileNames[], seen: readonly string[] = []): string[] {
  const target = fileOf(from, path, files);
  if (target === undefined || seen.includes(`${target.path} ${name}`)) return [];
  const own = target.names.filter((other) => name === '*' || name === 'default' || other.name === name).map((other) => `${target.path}#${other.name}`);
  const on = target.handsOn.filter(({ as }) => name === '*' || as === '*' || as === name).flatMap((one) => follow({ ...one, name: one.as === '*' ? name : one.name }, target.path, files, [...seen, `${target.path} ${name}`]));
  return [...own, ...on];
}

// Where the names used inside one declared name lead, as "file#name".
function usesOf(file: FileNames, uses: readonly string[], files: readonly FileNames[]): string[] {
  const own = file.names.filter(({ name }) => uses.includes(name)).map(({ name }) => `${file.path}#${name}`);
  const others = file.imports === null
    ? files.filter((other) => other !== file && sameKind(file.path, other.path)).flatMap((other) => other.names.filter(({ name }) => uses.includes(name)).map(({ name }) => `${other.path}#${name}`))
    : file.imports.filter(({ as }) => uses.includes(as)).flatMap((one) => follow(one, file.path, files));
  return [...own, ...others];
}

export type Uses = ReadonlyMap<string, readonly string[]>;

export function usesBetween(files: readonly FileNames[]): Uses {
  return new Map(files.flatMap((file) => file.names.map(({ name, uses }) => [`${file.path}#${name}`, usesOf(file, uses, files)] as const)));
}

export function reachedFrom(starts: readonly string[], uses: Uses): Set<string> {
  const reached = new Set(starts);
  for (const name of reached) for (const used of uses.get(name) ?? []) reached.add(used);
  return reached;
}
