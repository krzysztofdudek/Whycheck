import type { Fault } from '../report/fault.ts';

export interface Own {
  touched: ReadonlySet<string>;
  files: ReadonlySet<string>;
  areas: ReadonlySet<string>;
  sources: ReadonlySet<string>;
}

// Does a fault lie in what the change itself touches? Its place is a sentence, an area, a source, a file, or a name or a line in one.
export function isOwn({ where }: Fault, { touched, files, areas, sources }: Own): boolean {
  const file = where.replace(/(?:#[^#]*|:\d+)$/, '');
  return touched.has(where) || files.has(file) || areas.has(where) || [...sources].some((name) => where === name || where.startsWith(`${name}: `));
}

export function splitDebt(faults: readonly Fault[], before: readonly Fault[]): { fresh: Fault[]; debt: Fault[] } {
  const old = new Set(before.map(({ where, why }) => `${where}\n${why}`));
  const isOld = ({ where, why }: Fault): boolean => old.has(`${where}\n${why}`);
  return { fresh: faults.filter((one) => !isOld(one)), debt: faults.filter(isOld) };
}
