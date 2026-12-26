import type { FileNames } from './names.ts';

function joined(from: string, module: string): string {
  const parts = from.split('/').slice(0, -1);
  for (const part of module.split('/')) {
    if (part === '..') parts.pop();
    else if (part !== '.') parts.push(part);
  }
  return parts.join('/');
}

function sameFile(path: string, wanted: string): boolean {
  const bare = (text: string): string => text.replace(/\.[cm]?[jt]sx?$/, '');
  return path === wanted || bare(path) === bare(wanted) || bare(path) === `${wanted}/index`;
}

// Where the names used inside one declared name lead, as "file#name".
function usesOf(file: FileNames, uses: readonly string[], files: readonly FileNames[]): string[] {
  const own = file.names.filter(({ name }) => uses.includes(name)).map(({ name }) => `${file.path}#${name}`);
  if (file.imports === null) {
    const kind = file.path.slice(file.path.lastIndexOf('.'));
    return [...own, ...files.filter((other) => other !== file && other.path.endsWith(kind)).flatMap((other) => other.names.filter(({ name }) => uses.includes(name)).map(({ name }) => `${other.path}#${name}`))];
  }
  const others = file.imports.filter(({ as }) => uses.includes(as)).flatMap(({ from, name }) => {
    const target = files.find(({ path }) => from.startsWith('.') && sameFile(path, joined(file.path, from)));
    if (target === undefined) return [];
    return target.names.filter((other) => name === '*' || name === 'default' || other.name === name).map((other) => `${target.path}#${other.name}`);
  });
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
