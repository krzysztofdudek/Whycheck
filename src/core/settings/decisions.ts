import { onlyKeys, record, wrong } from './read-key.ts';

// Who decides simple questions with a number, and with which model.
export interface Decisions {
  provider: string;
  model: string;
}

const KNOWN: Readonly<Record<string, string>> = { subq: 'subq-snap-1.3', none: '' };

export const DECISIONS: Decisions = { provider: 'subq', model: 'subq-snap-1.3' };

export function readDecisions(value: unknown): Decisions {
  const given = record(value, 'decisions');
  onlyKeys(given, ['provider', 'model'], 'decisions');
  const provider = given.provider ?? DECISIONS.provider;
  const usual = KNOWN[provider];
  if (usual === undefined) throw wrong(`decisions.provider is ${provider}, which nobody knows`, `use one of ${Object.keys(KNOWN).join(', ')}`);
  return { provider, model: given.model ?? usual };
}
