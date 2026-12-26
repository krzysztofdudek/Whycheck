export interface Files {
  read(path: string): string | null;
  list(folder: string): string[];
  write(path: string, text: string): void;
}
