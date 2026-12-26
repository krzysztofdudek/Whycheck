export interface Fault {
  kind: string;
  where: string;
  why: string;
  next: string;
  // Set when what it names stood there before the change.
  old?: true;
}

export class Stopped extends Error {
  readonly fault: Fault;

  constructor(fault: Fault) {
    super(fault.why);
    this.fault = fault;
  }
}

export interface Answer {
  text: string;
  exit: 0 | 1 | 2;
}

export function faultText({ kind, where, why, next }: Fault): string {
  return `${kind.padEnd(11)} ${where}\n   why:  ${why}\n   next: ${next}\n`;
}

export function columns(rows: readonly (readonly string[])[]): string {
  const widths = (rows[0] ?? []).map((_, index) => Math.min(44, Math.max(...rows.map((row) => (row[index] ?? '').length))));
  return rows.map((row) => `  ${row.map((cell, index) => (index === row.length - 1 ? cell : cell.padEnd(widths[index] ?? 0))).join('  ')}`.trimEnd()).join('\n');
}
