import type { StreamAr } from './stream/stream.ar';
import type { StreamPolisGap } from './stream-polis.types';

/**
 * Годится ли номер потока для имени в polis: он есть и в школе один такой.
 * `streams` — все потоки школы.
 */
export class StreamNumbersDqs {
  private readonly times = new Map<number, number>();

  constructor(streams: readonly StreamAr[]) {
    for (const stream of streams) {
      const number = stream.number();
      if (number === undefined) continue;
      this.times.set(number, (this.times.get(number) ?? 0) + 1);
    }
  }

  /** Почему номер не годится; `undefined` — годится. */
  gapOf(stream: StreamAr): StreamPolisGap | undefined {
    const number = stream.number();
    if (number === undefined) return { kind: 'no_number' };
    if (this.times.get(number) !== 1) return { kind: 'same_number' };
    return undefined;
  }
}
