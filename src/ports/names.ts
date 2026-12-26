import type { FileNames } from '../core/places/names.ts';

export interface Names {
  of(path: string, text: string): Promise<FileNames | null>;
}
