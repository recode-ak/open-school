import type { StreamAr } from '@o-scl/domain/stream';

/**
 * Номера прежних потоков. Нумератор появился позже них: номер стоит только в
 * конце названия («Алгоритмика - 7»). `lastBefore` — последний номер «до
 * системы»: больше него выдаёт нумератор, и чужой номер занять нельзя.
 */
export class PastNumbers {
  private readonly byTitle = new Map<string, number>();
  readonly problems: readonly string[];

  constructor(
    streams: readonly StreamAr[],
    private readonly lastBefore: number,
  ) {
    const taken = new Set(streams.flatMap((it) => it.number() ?? []));
    const problems: string[] = [];
    for (const stream of streams) {
      if (stream.number() !== undefined) continue;
      const { title } = stream.view();
      const number = Number(/\s-\s(\d+)$/.exec(title)?.[1] ?? Number.NaN);
      if (Number.isNaN(number)) problems.push(`«${title}»: номера нет`);
      else if (number < 1 || number > this.lastBefore) {
        problems.push(`«${title}»: номер не от 1 до ${this.lastBefore}`);
      } else if (taken.has(number)) problems.push(`«${title}»: номер занят`);
      else {
        taken.add(number);
        this.byTitle.set(stream.uuid, number);
      }
    }
    this.problems = problems;
  }

  /** Номер из названия; `undefined` — номер у потока уже есть или негоден. */
  proposed({ uuid }: StreamAr): number | undefined {
    return this.byTitle.get(uuid);
  }
}
