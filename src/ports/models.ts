export interface Question {
  model: string;
  effort: 'low' | 'medium';
  system: string;
  prompt: string;
}

// ask returns null when no answer came.
export interface Models {
  ask(question: Question): Promise<string | null>;
}
