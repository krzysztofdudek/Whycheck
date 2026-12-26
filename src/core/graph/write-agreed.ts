import { parseDocument } from 'yaml';
import type { Quote } from './sentence.ts';

export function writeAgreed(text: string, name: string, yes: Quote, of: string): string {
  const document = parseDocument(text);
  document.setIn([name, 'agreed'], document.createNode({ ...yes, of }, { flow: true }));
  return document.toString({ lineWidth: 0, flowCollectionPadding: false });
}
