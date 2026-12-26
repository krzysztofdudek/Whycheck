import { FENCE_RULE, fence } from './fence.ts';

export function confirmBroken(path: string, code: string, sentence: string, situation: string): string {
  return `${FENCE_RULE}\n\nWhat was agreed: ${sentence}\n\nThe file ${path}:\n${fence(code)}\n\nAnother reader says that this code breaks it:\n${fence(situation)}\n\nFollow the code step by step through that situation. Can it happen in ordinary use, would somebody mind, and does the code then do something else than what was agreed? When another file may take care of it, answer no. The first word of your answer is yes or no.`;
}
