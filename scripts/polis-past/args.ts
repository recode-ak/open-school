import type { PolisPastArgs } from './polis-past.types';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Разбор вызова `polis-past`: незнакомое и неполное — отказ, не догадка. */
export class PolisPastCall {
  static readonly USAGE = [
    'Отчёт:  bun run scripts/polis-past.ts [--polis <адрес> --school <uuid полиса школы>] [--left <файл>]',
    'Запись: … --polis <адрес> --school <uuid> [--left <файл>] --write <uuid потока>…',
    'Номера: bun run scripts/polis-past.ts numbers [--write]',
  ].join('\n');

  constructor(private readonly args: readonly string[]) {}

  /** `undefined` — вызов неверен. */
  parsed(): PolisPastArgs | undefined {
    const { args } = this;
    const [first, ...others] = args;
    if (first === 'numbers') {
      const write = others[0] === '--write';
      if (others.length > (write ? 1 : 0)) return undefined;
      return { mode: 'numbers', write, streamIds: [] };
    }
    const at = args.indexOf('--write');
    const write = at !== -1;
    const streamIds = write ? args.slice(at + 1) : [];
    const named = this.named(write ? args.slice(0, at) : args);
    if (named === undefined) return undefined;
    const polisUrl = named.get('--polis');
    const schoolPolisId = named.get('--school');
    const leftFile = named.get('--left');
    // Одно без другого не прочитать; запись — только в названный адрес.
    if ((polisUrl === undefined) !== (schoolPolisId === undefined)) {
      return undefined;
    }
    if (write && (polisUrl === undefined || streamIds.length === 0)) {
      return undefined;
    }
    const uuids = [...streamIds, ...(schoolPolisId ? [schoolPolisId] : [])];
    if (!uuids.every((it) => UUID.test(it))) return undefined;
    return {
      mode: 'report',
      write,
      streamIds: [...new Set(streamIds)],
      ...(polisUrl !== undefined && { polisUrl }),
      ...(schoolPolisId !== undefined && { schoolPolisId }),
      ...(leftFile !== undefined && { leftFile }),
    };
  }

  private named(
    args: readonly string[],
  ): ReadonlyMap<string, string> | undefined {
    const named = new Map<string, string>();
    for (let i = 0; i < args.length; i += 2) {
      const [key = '', value] = args.slice(i, i + 2);
      const isKnown = ['--polis', '--school', '--left'].includes(key);
      if (!isKnown || !value || value.startsWith('--') || named.has(key)) {
        return undefined;
      }
      named.set(key, value);
    }
    return named;
  }
}
