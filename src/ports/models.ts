// strong is a model that judges, as strong as Sonnet at least. small is the cheapest one that writes small programs well.
export type Strength = 'strong' | 'small';
export type Shape = 'list' | 'object' | 'words';

export interface Question {
  who: Strength;
  // What an answer has to hold to be one.
  shape: Shape;
  // Whether the JSON of an answer has all that was asked for.
  fits?(read: unknown): boolean;
  system: string;
  prompt: string;
  // The same question may be answered anew, by somebody who does not know the first answer.
  number?: number;
  // The answer is needed only by a later command, so nobody waits for it now.
  later?: boolean;
}

export interface Waiting {
  who: Strength;
  file: string;
  // Why an answer that is there is none.
  wrong: string | null;
  later: boolean;
}

// Nothing here asks a model. ask gives the answer that a helper of the agent wrote down, or null, and then the question waits.
export interface Models {
  ask(question: Question): Promise<string | null>;
  waiting(): readonly Waiting[];
  // Is there a question without whose answer the command cannot end?
  waits(): boolean;
}
