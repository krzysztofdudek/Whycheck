import type { Call, Result } from '../core/examples/example.ts';
import type { Settings } from '../core/settings/settings.ts';

export interface Product {
  run(root: string, calls: readonly Call[], settings: Settings): Promise<(Result | null)[]>;
}
