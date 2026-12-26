export interface Place {
  file: string;
  name: string | null;
}

export function parsePlace(text: string): Place {
  const at = text.indexOf('#');
  return at === -1 ? { file: text, name: null } : { file: text.slice(0, at), name: text.slice(at + 1) };
}

export function placeText({ file, name }: Place): string {
  return name === null ? file : `${file}#${name}`;
}
