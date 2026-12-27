import type { Question } from '../../ports/models.ts';

// rate says that the provider wants a pause before the next question, and final that asking again changes nothing.
export type Asked = { answer: string } | { failure: string; then?: 'rate' | 'final' };

export interface Provider {
  // What may not be shown to anybody.
  keys: readonly string[];
  ask(question: Question, limit: number): Promise<Asked>;
}

// The names of the variables that the tool takes its address and its key from.
export interface Own {
  endpoint: string;
  key: string;
  // More of its variables that no program may see.
  hidden: readonly string[];
}
