import type { Screen } from '../core/settings/settings.ts';

export interface Picture {
  width: number;
  height: number;
  // Red, green, blue and opacity of each point, row by row.
  points: Uint8Array;
}

// Null when there is no browser, or the page did not open.
export interface Screens {
  draw(page: string, size: Pick<Screen, 'width' | 'height'>): Promise<Picture | null>;
}
