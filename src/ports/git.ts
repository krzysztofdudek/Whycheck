export interface Git {
  // The commit a change is measured from, or null in a repository without commits.
  base(ref: string | null): Promise<string | null>;
  changed(base: string): Promise<string[]>;
  tracked(): Promise<string[]>;
  // What was changed in each of these files since the base, as + and - lines without numbers.
  diff(base: string | null, paths: readonly string[]): Promise<Map<string, string>>;
  // Changed files that the next commit would leave out.
  unstaged(): Promise<string[]>;
  commitHook(): Promise<{ path: string; text: string | null }>;
  setCommitHook(text: string): Promise<void>;
  lastTag(): Promise<string | null>;
  listAt(base: string, folder: string): Promise<string[]>;
  // A copy of the whole tree at the base, as a folder from the root.
  copyOf(base: string): Promise<string>;
}
