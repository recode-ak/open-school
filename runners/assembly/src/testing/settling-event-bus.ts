import type { AnyEventDef } from 'dmg-core';
import type { EnvelopeOf, EventBus, EventEnvelope } from 'dmg-core/app';

/**
 * Шина мира тестов поверх боевой: помнит запущенные обработчики, и
 * `delivered()` дожидается их — в том числе запущенных событиями других
 * обработчиков — без пауз. Доставку, снимок подписчиков и лог ошибки
 * обработчика ведёт внутренняя шина, как в боевой сборке: ожидание не бросает.
 */
export class SettlingEventBus implements EventBus {
  private readonly pending: Promise<void>[] = [];

  constructor(private readonly inner: EventBus) {}

  publish(envelope: EventEnvelope): void {
    this.inner.publish(envelope);
  }

  subscribe<D extends AnyEventDef>(
    def: D,
    handler: (envelope: EnvelopeOf<D>) => Promise<void>,
  ): () => void {
    return this.inner.subscribe(def, (envelope) => {
      const run = handler(envelope);
      // Исход разбирает внутренняя шина; ожиданию нужен только конец.
      this.pending.push(
        run.then(
          () => {},
          () => {},
        ),
      );
      return run;
    });
  }

  /** Нет обработчиков, которых `delivered()` ещё не дождалась. */
  get idle(): boolean {
    return this.pending.length === 0;
  }

  /** Дожидается всех запущенных обработчиков, пока не перестанут появляться новые. */
  async delivered(): Promise<void> {
    while (this.pending.length > 0) {
      await Promise.all(this.pending.splice(0));
    }
  }
}
