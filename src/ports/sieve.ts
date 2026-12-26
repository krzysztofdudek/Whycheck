import type { SieveQuestion } from '../core/sieve/questions.ts';

// How sure a decision model is of a yes to each question, from 0 to 1. Null when no answer came or no such model is set up.
export interface Sieve {
  ask(model: string, state: unknown, questions: Readonly<Record<string, SieveQuestion>>): Promise<Record<string, number> | null>;
}
