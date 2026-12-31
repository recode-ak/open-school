import { join } from 'node:path';
import {
  type Feed,
  FeedError,
  type FeedPage,
  type FeedSource,
  JsonFile,
} from 'dmg-core/app';
import { polisEvents } from 'open-polis/connect';
import { POLIS_FEED_FILE } from '../../runners/assembly/src/data-layout';

type Times = {
  /** Сколько ждать подключения polis и столько же — конца накопленного. */
  readonly connectMs: number;
  readonly pollMs: number;
};

/** Без шины polis пробует раз в 10 с, а отмечается без вестей — тоже раз в 10 с. */
const TIMES: Times = { connectMs: 60_000, pollMs: 200 };
const READER = 'rehearsal';
/** Чем читатель `dmg-core` говорит, что весть могла пройти мимо бота. */
const LOST =
  /\[feed-reader\] ((?:События издателя \S+ не приходят|Место издателя \S+ в журнале шины не нашлось|Файл закладки издателя \S+ не ).*?)(?: {2}\{|$)/;

/**
 * Вести polis боту на пустой шине. Сам бот встаёт в её конец при первом удачном
 * чтении, а сверки начинает, не дожидаясь его: весть о деле, закрытом раньше,
 * он бы пропустил. Поэтому место за него занимает репетиция, до его запуска, —
 * как на сервере, где закладка и шина живут дольше бота.
 */
export class PolisNews {
  private readonly source: FeedSource;

  constructor(
    feed: Feed,
    private readonly times: Times = TIMES,
  ) {
    this.source = feed.from(polisEvents.name);
  }

  /**
   * Ждёт, пока polis подключится и отдаст накопленное без шины, и ставит
   * закладку бота за ним; не дождался — исключение. Накопленное кончилось, когда
   * polis отметился, а журнал не вырос: партия была пустой.
   */
  async placeIn(dbDir: string): Promise<void> {
    const seconds = this.times.connectMs / 1000;
    let last = await this.until(
      `polis не подключился к шине за ${seconds} с: запущен ли он и тот ли у него FEED_URL`,
      () => this.page(),
    );
    const { next } = await this.until(
      `polis не отдал накопленное за ${seconds} с`,
      async () => {
        const page = await this.page();
        if (page === undefined) return undefined;
        const isSame = page.next?.seq === last.next?.seq;
        if (isSame && page.publisher.mark > last.publisher.mark) return page;
        if (!isSame) last = page;
        return undefined;
      },
    );
    await new JsonFile(join(dbDir, POLIS_FEED_FILE)).write({ cursor: next });
  }

  /** Строка журнала бота — о том, что весть могла пройти мимо; какая. */
  static lost(line: string): string | undefined {
    return LOST.exec(line)?.[1];
  }

  /** Конец журнала и отметка polis; его нет на связи — `undefined`. */
  private async page(): Promise<(FeedPage & { kind: 'page' }) | undefined> {
    try {
      const page = await this.source.read(READER);
      return page.kind === 'page' ? page : undefined;
    } catch (error) {
      if (error instanceof FeedError && error.kind === 'unavailable') {
        return undefined;
      }
      throw error;
    }
  }

  private async until<T>(
    fault: string,
    probe: () => Promise<T | undefined>,
  ): Promise<T> {
    const deadline = performance.now() + this.times.connectMs;
    for (;;) {
      const found = await probe();
      if (found !== undefined) return found;
      if (performance.now() > deadline) throw new Error(fault);
      await Bun.sleep(this.times.pollMs);
    }
  }
}
