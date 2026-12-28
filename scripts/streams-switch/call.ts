import type { SwitchArgs } from './streams-switch.types';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const FLAGS = ['--write', '--again'];

/** Разбор вызова `streams-switch`: незнакомое и неполное — отказ, не догадка. */
export class SwitchCall {
  static readonly USAGE = [
    'Переход: bun run scripts/streams-switch.ts --polis <адрес> --school <uuid полиса школы> [--write [--again]]',
    'Откат:   bun run scripts/streams-switch.ts back --polis <адрес> --school <uuid> [--write]',
    'Окна:    bun run scripts/streams-switch.ts windows --polis <адрес> --school <uuid>',
  ].join('\n');

  constructor(private readonly args: readonly string[]) {}

  /** `undefined` — вызов неверен. */
  parsed(): SwitchArgs | undefined {
    const [first = '', ...others] = this.args;
    const mode = first === 'back' || first === 'windows' ? first : 'forward';
    const rest = mode === 'forward' ? this.args : others;
    const [a, polisOrSchool, b, schoolOrPolis, ...flags] = rest;
    const named = new Map([
      [a, polisOrSchool],
      [b, schoolOrPolis],
    ]);
    const polisUrl = named.get('--polis');
    const schoolPolisId = named.get('--school');
    const [write, again] = FLAGS.map((it) => flags.includes(it));
    const isKnown = flags.every((it) => FLAGS.includes(it));
    if (!isKnown || new Set(flags).size !== flags.length) return undefined;
    if (!polisUrl || !schoolPolisId || !UUID.test(schoolPolisId)) {
      return undefined;
    }
    if (again && (mode !== 'forward' || !write)) return undefined;
    if (write && mode === 'windows') return undefined;
    return {
      mode,
      write: write === true,
      again: again === true,
      polisUrl,
      schoolPolisId,
    };
  }
}
