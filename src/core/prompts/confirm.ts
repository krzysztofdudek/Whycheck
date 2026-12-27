import { FENCE_RULE, fence } from './fence.ts';

export function confirmPrompt(asked: string, finding: string): string {
  return `Somebody was asked this:\n\n${asked}\n\nTheir answer held this finding:\n${fence(finding)}\n\nThink it through. Is the finding right, in an ordinary situation, and is it about what was asked? Do not answer the question above. Answer with this JSON alone: {"right":true} or {"right":false}`;
}

export function isConfirmed(read: unknown): read is { right: boolean } {
  return typeof read === 'object' && read !== null && 'right' in read && typeof read.right === 'boolean';
}

export function setAsidePrompt(findings: readonly string[], words: string): string {
  return `${FENCE_RULE}\n\nA check found this in a product:\n${findings.map((one) => fence(one)).join('\n')}\n\nA person was shown it and answered:\n${fence(words)}\n\nDo their words say that it is fine as it is, or that it is no fault? A demand to change or remove something says the opposite. Answer with this JSON alone: {"right":true} or {"right":false}`;
}
