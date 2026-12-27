import { parseDocument } from 'yaml';
import type { Quote } from './sentence.ts';

const FORM = { lineWidth: 0, flowCollectionPadding: false } as const;

export function writeAgreed(text: string, name: string | null, yes: Quote, of: string): string {
  const document = parseDocument(text);
  document.setIn(name === null ? ['agreed'] : [name, 'agreed'], document.createNode({ ...yes, of }, { flow: true }));
  return document.toString(FORM);
}

export function writeAnswer(text: string, name: string, answer: Quote): string {
  const document = parseDocument(text);
  document.deleteIn([name, 'asks']);
  if (!document.hasIn([name, 'from'])) document.setIn([name, 'from'], document.createNode([]));
  document.addIn([name, 'from'], document.createNode({ ...answer }, { flow: true }));
  return document.toString(FORM);
}
