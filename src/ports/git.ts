export interface Git {
  // The commit a change is measured from, or null in a repository without commits.
  base(ref: string | null): Promise<string | null>;
  changed(base: string): Promise<string[]>;
  tracked(): Promise<string[]>;
  listAt(base: string, folder: string): Promise<string[]>;
  // A copy of the whole tree at the base, as a folder from the root.
  copyOf(base: string): Promise<string>;
}
