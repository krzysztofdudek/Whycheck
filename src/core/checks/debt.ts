import type { Fault } from '../report/fault.ts';

export function splitDebt(faults: readonly Fault[], before: readonly Fault[]): { fresh: Fault[]; debt: Fault[] } {
  const old = new Set(before.map(({ where, why }) => `${where}\n${why}`));
  const isOld = ({ where, why }: Fault): boolean => old.has(`${where}\n${why}`);
  return { fresh: faults.filter((one) => !isOld(one)), debt: faults.filter(isOld) };
}
