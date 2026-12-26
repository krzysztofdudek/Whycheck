export interface DeclaredName {
  name: string;
  line: number;
  text: string;
  uses: readonly string[];
}

export interface ImportedName {
  from: string;
  name: string;
  as: string;
}

export interface FileNames {
  path: string;
  names: readonly DeclaredName[];
  // null in a language whose imports are not read: a name then leads to every file of that language that declares it.
  imports: readonly ImportedName[] | null;
  // Names that this file only passes on from another one. as is * when it passes on all of them.
  handsOn: readonly ImportedName[];
}
