import { CifError, SymmetryError } from '../crystal';
import { EMPTY_MODEL, type Model, type SavedCamera } from '../model/types';
import { SelectionError } from '../model/selection';
import { count } from '../util/text';
import { readScript, readWords, resolveName } from './parser';
import { commandNames, COMMANDS } from './registry';
import { type CameraMove, type CommandContext, CommandError } from './types';

export interface LogEntry {
  readonly id: number;
  readonly kind: 'command' | 'output' | 'error';
  readonly text: string;
}

export interface HistoryState {
  /** What undo and redo would do, or null. */
  readonly undo: string | null;
  readonly redo: string | null;
}

/** A command that was run, and where the viewer was when that matters. */
export interface Recorded {
  readonly text: string;
  readonly camera?: SavedCamera;
}

export interface BusEvents {
  onModel(model: Model): void;
  onCamera(move: CameraMove): void;
  onLog(entry: LogEntry): void;
  onPending(count: number, activity: string): void;
  onHistory(state: HistoryState): void;
}

export type Host = Pick<CommandContext, 'camera' | 'file' | 'show' | 'picture'>;

interface Step {
  readonly commands: readonly Recorded[];
  readonly title?: string;
  /** Whether nothing from before it is left. */
  readonly fresh?: boolean;
  readonly before: Model;
  readonly after: Model;
  /** Where the viewer was before, if this moved them. */
  readonly camera: SavedCamera | null;
  /** Whether the next one of its kind takes its place, as while a slider is dragged. */
  readonly merges: string | null;
}

const MOST_STEPS = 200;

/** Errors that say what to do, and aren't a fault of ours. */
const isKnown = (error: unknown): error is Error =>
  error instanceof CommandError ||
  error instanceof SelectionError ||
  error instanceof CifError ||
  error instanceof SymmetryError ||
  (error instanceof Error && error.name === 'LibraryError');

/**
 * The one way to change anything. Buttons run the same commands that people can type, and both end
 * up in the log. Each command makes a new model out of the one before, so undo only goes back to it.
 */
export class CommandBus {
  model: Model = EMPTY_MODEL;
  private steps: Step[] = [];
  private undone: Step[] = [];
  private queue: Promise<unknown> = Promise.resolve();
  private pending = 0;
  private nextId = 1;
  /** Where scenes think that the viewer is, while a session is opened. */
  private replayed: SavedCamera | null = null;

  constructor(
    private readonly host: Host,
    private readonly events: BusEvents,
  ) {}

  /** Everything that led to what is shown, from nothing. */
  get recorded(): readonly Recorded[] {
    const start = this.steps.findLastIndex(({ fresh }) => fresh);
    return this.steps.slice(Math.max(0, start)).flatMap(({ commands }) => commands);
  }

  /** Run one or more commands. Stops at the first that fails; resolves to whether all worked. */
  run(text: string, options: { merge?: string } = {}): Promise<boolean> {
    return this.enqueue(async () => {
      const lines = readScript(text);
      const isLong = new Set(lines.map(({ line }) => line)).size > 1;
      for (const [i, line] of lines.entries()) {
        const worked = await this.perform(
          line.text,
          options.merge ?? null,
          isLong ? `Line ${line.line}: ` : '',
        );
        if (worked) continue;
        const left = lines.length - i - 1;
        if (isLong && left > 0) this.log('error', `${count(left, 'command')} after it didn’t run.`);
        return false;
      }
      return true;
    });
  }

  /**
   * Take the place of everything with what these commands make. Undo brings it back in one go.
   * Commands from `moves` on may move the viewer, as the last step of a tour does.
   */
  open(
    title: string,
    commands: readonly Recorded[],
    {
      moves = Infinity,
      merge = null,
      quiet = false,
    }: { moves?: number; merge?: string | null; quiet?: boolean } = {},
  ): Promise<boolean> {
    return this.enqueue(async () => {
      const last = this.steps.at(-1);
      const merges = merge !== null && last?.merges === merge;
      const before = merges ? last.before : this.model;
      const camera = merges ? last.camera : this.host.camera();
      if (merges) this.steps.pop();
      this.model = EMPTY_MODEL;
      let failed = 0;
      const done: Recorded[] = [];
      const cameras: CameraMove[] = [];
      for (const [i, command] of commands.entries()) {
        this.events.onPending(this.pending, `Opening ${title}…`);
        this.replayed = command.camera ?? null;
        try {
          const { model, camera: move, once } = await this.execute(command.text);
          if (model) this.model = model;
          if (!once) done.push(command);
          if (move && i >= moves) cameras.push(move);
        } catch (error) {
          failed++;
          this.fail(error, `${command.text}: `);
        }
      }
      this.replayed = null;
      this.push({
        commands: done,
        title,
        fresh: true,
        before,
        after: this.model,
        camera,
        merges: merge,
      });
      this.events.onModel(this.model);
      cameras.forEach((move) => this.events.onCamera(move));
      if (!quiet || failed > 0) {
        this.log(
          'output',
          failed === 0
            ? `Opened ${title}.`
            : `Opened ${title}. ${count(failed, 'command')} failed, so something is missing.`,
        );
      }
      return failed === 0;
    });
  }

  report(error: unknown): void {
    this.fail(error, '');
  }

  say(text: string): void {
    this.log('output', text);
  }

  private enqueue(job: () => Promise<boolean>): Promise<boolean> {
    this.events.onPending(++this.pending, '');
    const result = this.queue
      .then(job)
      .catch((error: unknown) => {
        this.fail(error, '');
        return false;
      })
      .finally(() => this.events.onPending(--this.pending, ''));
    this.queue = result;
    return result;
  }

  private async execute(text: string) {
    const [, word = '', tail = ''] = /^(\S+)\s*(.*)$/s.exec(text.trim()) ?? [];
    const name = resolveName(word, commandNames());
    const spec = COMMANDS[name]!;
    const words = readWords(tail);
    // A name in quotes, as our own commands write it, is without them.
    const quoted = /^"([^"]*)"$/.exec(tail.trim());
    const args = spec.rest ? (tail.trim() ? [quoted ? quoted[1]! : tail.trim()] : []) : words;
    const outcome = await spec.run(this.context(), args);
    return { ...outcome, name, once: !!spec.once };
  }

  private async perform(text: string, merge: string | null, where: string): Promise<boolean> {
    const last = this.steps.at(-1);
    const merges = merge && last?.merges === merge && this.undone.length === 0;
    if (!merges) this.log('command', text);
    try {
      const camera = this.host.camera();
      const before = this.model;
      const { model, say, camera: move, once, name } = await this.execute(text);
      if (model) this.model = model;
      if (!once) {
        const command: Recorded = { text, ...(name === 'scene' ? { camera } : {}) };
        if (merges) {
          this.steps.pop();
          this.steps.push({ ...last, commands: [command], after: this.model });
          this.events.onHistory(this.history());
          this.relog(text);
        } else
          this.push({
            commands: [command],
            before,
            after: this.model,
            camera: move ? camera : null,
            merges: merge,
          });
      }
      if (model) this.events.onModel(this.model);
      if (move) this.events.onCamera(move);
      if (say && !merges) this.log('output', say);
      return true;
    } catch (error) {
      if (merges) this.log('command', text);
      this.fail(error, where);
      return false;
    }
  }

  private context(): CommandContext {
    return {
      model: this.model,
      camera: () => this.replayed ?? this.host.camera(),
      file: this.host.file,
      show: this.host.show,
      picture: this.host.picture,
      progress: (text) => this.events.onPending(this.pending, text),
      undo: (steps) => this.goBack(steps),
      redo: (steps) => this.goForward(steps),
    };
  }

  private push(step: Step): void {
    this.undone = [];
    this.steps.push(step);
    // Everything is made again from the commands, so old steps are joined and not dropped.
    if (this.steps.length > MOST_STEPS) {
      const [first, second, ...rest] = this.steps as [Step, Step, ...Step[]];
      const commands = second.fresh ? second.commands : [...first.commands, ...second.commands];
      this.steps = [{ ...second, commands, before: first.before }, ...rest];
    }
    this.events.onHistory(this.history());
  }

  private goBack(steps: number): string {
    const taken: string[] = [];
    for (let i = 0; i < steps; i++) {
      const step = this.steps.pop();
      if (!step) break;
      this.undone.push(step);
      this.model = step.before;
      if (step.camera) this.events.onCamera({ kind: 'to', camera: step.camera });
      taken.push(titleOf(step));
    }
    if (taken.length === 0) throw new CommandError('There is nothing to undo.');
    this.changed();
    return `Took back: ${taken.join('; ')}`;
  }

  private goForward(steps: number): string {
    const again: string[] = [];
    for (let i = 0; i < steps; i++) {
      const step = this.undone.pop();
      if (!step) break;
      this.steps.push(step);
      this.model = step.after;
      again.push(titleOf(step));
    }
    if (again.length === 0) throw new CommandError('There is nothing to redo.');
    this.changed();
    return `Did again: ${again.join('; ')}`;
  }

  private changed(): void {
    this.events.onModel(this.model);
    this.events.onHistory(this.history());
  }

  private history(): HistoryState {
    const [step, undone] = [this.steps.at(-1), this.undone.at(-1)];
    return { undo: step ? titleOf(step) : null, redo: undone ? titleOf(undone) : null };
  }

  private fail(error: unknown, where: string): void {
    if (!isKnown(error)) console.error(error);
    const text = error instanceof Error ? error.message : String(error);
    this.log('error', where + (isKnown(error) ? text : `Something went wrong: ${text}`));
  }

  private lastCommand = 0;

  private log(kind: LogEntry['kind'], text: string): void {
    const id = this.nextId++;
    if (kind === 'command') this.lastCommand = id;
    this.events.onLog({ id, kind, text });
  }

  /** The log shows only where a slider ended up. */
  private relog(text: string): void {
    this.events.onLog({ id: this.lastCommand, kind: 'command', text });
  }
}

const titleOf = ({ title, commands }: Step): string =>
  title
    ? `open ${title}`
    : commands.length === 1
      ? commands[0]!.text
      : `${count(commands.length, 'command')}`;
