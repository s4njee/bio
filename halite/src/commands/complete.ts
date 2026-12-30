import { LIBRARY } from '../data/library';
import type { Model } from '../model/types';
import { activeObject } from '../model/types';
import { NAMED } from '../ui/theme/element-colors';
import { TOURS } from '../learn/tours';
import { commandNames, COMMANDS } from './registry';
import type { ParamKind } from './types';

export interface Completion {
  /** Where the word begins that the options are for. */
  readonly start: number;
  readonly options: readonly string[];
}

/** What could come next in a line that is being typed, or null. */
export function complete(text: string, model: Model): Completion | null {
  const from = Math.max(text.lastIndexOf('\n'), text.lastIndexOf(';')) + 1;
  const line = text.slice(from);
  const words = line.trimStart().split(/\s+/);
  const word = words.at(-1)!;
  const start = text.length - word.length;
  const offer = (all: readonly string[]): Completion | null => {
    const options = [...new Set(all)]
      .filter((one) => one.toLowerCase().startsWith(word.toLowerCase()))
      .sort();
    return options.length > 0 ? { start, options: options.map((one) => `${one} `) } : null;
  };
  if (words.length === 1) return offer(commandNames());
  const spec = COMMANDS[words[0]!.toLowerCase()];
  if (!spec) return null;
  const param = spec.params[Math.min(words.length - 2, spec.params.length - 1)];
  return param?.kind ? offer(wordsFor(param.kind, model)) : null;
}

function wordsFor(kind: ParamKind, model: Model): readonly string[] {
  if (typeof kind !== 'string') return kind;
  const sites = activeObject(model)?.crystal.sites ?? [];
  const parts = [...sites.map(({ element }) => element), ...sites.map(({ label }) => label)];
  const objects = model.objects.map(({ name }) => name);
  switch (kind) {
    case 'structure':
      return LIBRARY.map(({ id }) => id);
    case 'object':
      return [...objects, ...parts, 'all'];
    case 'element':
      return [...parts, 'by'];
    case 'selection':
      return [
        ...parts,
        ...Object.keys(model.names),
        'all',
        'none',
        'selected',
        'not',
        'near',
        'layer',
        'cations',
        'anions',
      ];
    case 'color':
      return Object.keys(NAMED);
    case 'scene':
      return model.scenes.map(({ name }) => name);
    case 'command':
      return commandNames();
    case 'tour':
      return TOURS.map(({ id }) => id);
    default:
      return [];
  }
}

/** The part that all of them begin with. */
export function commonStart(options: readonly string[]): string {
  let common = options[0] ?? '';
  for (const option of options) while (!option.startsWith(common)) common = common.slice(0, -1);
  return common;
}
