import type { RehearsalArgs } from './rehearsal.types';

/** Живой polis школы на сервере. */
const LIVE_POLIS_PORT = 4530;
/** Порты сервисов сервера: шина репетиции их не берёт и свободными. */
const TAKEN_PORTS = [
  ...[3101, 4173, 4517, 4518, 4519, 4520],
  ...[LIVE_POLIS_PORT, 4531, 4630, 8443],
];
const FEED_PORT = 4631;
const MINUTES = 10;
/** Пропущенные задания бот догоняет через 3 минуты, ровный час — через 5. */
const MIN_MINUTES = 7;

const FLAGS = ['--polis', '--minutes', '--shift', '--feed-port', '--bot'];

/** Разбор вызова `rehearsal`: незнакомое и неполное — отказ, не догадка. */
export class RehearsalCallLine {
  static readonly USAGE =
    `Репетиция: bun run scripts/rehearsal.ts <копия data> --polis http://127.0.0.1:<порт>
  --minutes <N>       сколько боту работать, ${MINUTES}; не меньше ${MIN_MINUTES}
  --shift <часы>      часы бота вперёд
  --feed-port <порт>  порт пустой шины, ${FEED_PORT}; не из занятых: ${TAKEN_PORTS.join(', ')}
  --bot <каталог>     другая версия школы, с установленными пакетами
polis — только пробный: 127.0.0.1 и не порт ${LIVE_POLIS_PORT}`;

  constructor(private readonly args: readonly string[]) {}

  /** `undefined` — вызов неверен. */
  parsed(): RehearsalArgs | undefined {
    const [copy, ...rest] = this.args;
    if (!copy || copy.startsWith('-')) return undefined;
    const flags = RehearsalCallLine.flagsOf(rest);
    const polisUrl = flags?.get('--polis');
    if (!flags || !polisUrl || !RehearsalCallLine.isTrial(polisUrl)) {
      return undefined;
    }
    const minutes = RehearsalCallLine.whole(flags.get('--minutes'), MINUTES);
    const shiftHours = RehearsalCallLine.whole(flags.get('--shift'), 0);
    const feedPort = RehearsalCallLine.whole(
      flags.get('--feed-port'),
      FEED_PORT,
    );
    if (!(minutes >= MIN_MINUTES) || Number.isNaN(shiftHours)) return undefined;
    if (!(feedPort > 1023 && feedPort < 65_536)) return undefined;
    if (TAKEN_PORTS.includes(feedPort)) return undefined;
    const bot = flags.get('--bot');
    return {
      ...{ copy, polisUrl, minutes, shiftHours, feedPort },
      ...(bot !== undefined && { bot }),
    };
  }

  /** Пары «ключ — значение»; повтор, обрывок и незнакомое — `undefined`. */
  private static flagsOf(
    rest: readonly string[],
  ): ReadonlyMap<string, string> | undefined {
    const flags = new Map<string, string>();
    for (let at = 0; at < rest.length; at += 2) {
      const [flag = '', value] = rest.slice(at, at + 2);
      if (!FLAGS.includes(flag) || flags.has(flag) || !value) return undefined;
      flags.set(flag, value);
    }
    return flags;
  }

  private static whole(text: string | undefined, usual: number): number {
    if (text === undefined) return usual;
    return /^\d{1,5}$/.test(text) ? Number(text) : Number.NaN;
  }

  /** На этой машине и не порт живого. */
  static isTrial(url: string): boolean {
    const port = /^http:\/\/127\.0\.0\.1:(\d{2,5})\/?$/.exec(url)?.[1];
    return port !== undefined && Number(port) !== LIVE_POLIS_PORT;
  }
}
