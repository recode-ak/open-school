import type { Timestamp } from 'dmg-core';
import type { Clock } from 'dmg-core/app';

/**
 * Сроки кругов, открытых в мире без сервиса: polis в памяти закрывает их только
 * по просьбе и никому об этом не говорит. Память живёт до перезапуска — вместе с
 * кругами.
 */
export class ExampleRoundTerms {
  private readonly ends = new Map<string, Timestamp>();
  private running: Promise<void> | undefined;

  constructor(
    private readonly clock: Clock,
    /** Закрывает круги с вышедшим сроком и рассказывает об этих. */
    private readonly close: (roundIds: readonly string[]) => Promise<void>,
  ) {}

  /** Круг открыт сейчас; без срока ждать нечего. */
  add(roundId: string, expiresAt: Timestamp | undefined): void {
    if (expiresAt !== undefined) this.ends.set(roundId, expiresAt);
  }

  /** Чей срок вышел — кончить, каждый один раз; одновременные вызовы ждут. */
  async settle(): Promise<void> {
    await this.running;
    const over = [...this.ends]
      .filter(([, at]) => at <= this.clock())
      .map(([roundId]) => roundId);
    if (over.length === 0) return;
    for (const roundId of over) this.ends.delete(roundId);
    this.running = this.close(over).finally(() => {
      this.running = undefined;
    });
    await this.running;
  }
}
