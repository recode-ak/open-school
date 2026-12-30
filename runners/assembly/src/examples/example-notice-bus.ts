import type { DomainEvent } from 'dmg-core';
import type { AppContext, Trace } from 'dmg-core/app';

/** Отдаёт вести polis шине приложения — как их отдала бы лента сервиса. */
export class ExampleNoticeBus {
  constructor(private readonly app: Pick<AppContext, 'bus' | 'clock'>) {}

  publish(notice: DomainEvent, aggregateId: string, trace: Trace): void {
    const { bus, clock } = this.app;
    void bus.publish({
      ...notice,
      eventId: crypto.randomUUID(),
      occurredAt: clock(),
      aggregateId,
      ...trace.toEnvelope(),
    });
  }
}
