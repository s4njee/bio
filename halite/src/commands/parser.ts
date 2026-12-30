import { closest } from '../util/closest';
import { CommandError } from './types';

export interface ScriptLine {
  readonly line: number;
  readonly text: string;
}

/** The commands of a script: one on each line, or several with semicolons. `#` starts a comment. */
export function readScript(text: string): ScriptLine[] {
  return text
    .split(/\r?\n/)
    .flatMap((whole, i) => splitLine(whole).map((part) => ({ line: i + 1, text: part })));
}

/** Parts between semicolons. What is in quotes stays as it is. */
function splitLine(line: string): string[] {
  const parts: string[] = [''];
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (c === '"') quoted = !quoted;
    const starts = c === '#' && (i === 0 || /\s/.test(line[i - 1]!));
    // A comment, and not a colour such as #57c99a.
    if (!quoted && starts && !/^#[0-9a-f]{6}\b/i.test(line.slice(i))) break;
    if (!quoted && c === ';') parts.push('');
    else parts[parts.length - 1] += c;
  }
  return parts.map((part) => part.trim()).filter(Boolean);
}

/**
 * The words of a command. Commas and spaces both separate; quotes and brackets hold together, so
 * that `(1 1 0)` and `[1, -1, 0]` are one word each.
 */
export function readWords(text: string): string[] {
  const words: string[] = [];
  const pattern = /"([^"]*)"|'([^']*)'|[([]([^)\]]*)[)\]]|[^\s,"'()[\]]+/g;
  for (const match of text.matchAll(pattern)) {
    words.push((match[1] ?? match[2] ?? match[3] ?? match[0]).trim());
  }
  return words;
}

/** The command that a word means: its name, or the start of only one. */
export function resolveName(word: string, names: readonly string[]): string {
  const wanted = word.toLowerCase();
  if (names.includes(wanted)) return wanted;
  const starting = names.filter((name) => name.startsWith(wanted));
  if (starting.length === 1) return starting[0]!;
  if (starting.length > 1) {
    throw new CommandError(`“${word}” could be ${starting.join(', ')}. Write a little more of it.`);
  }
  const guess = closest(wanted, names);
  throw new CommandError(
    `There is no command “${word}”.${guess ? ` Did you mean “${guess}”?` : ' Write help to see them all.'}`,
  );
}

/** Puts words together to a command that reads back the same. */
export const commandText = (name: string, args: readonly (string | number)[]): string =>
  [name, ...args.map((arg) => quote(String(arg)))].join(' ');

const quote = (word: string) =>
  /^[^\s,;"'()[\]#]+$/.test(word) ? word : `"${word.replaceAll('"', '')}"`;
