import type { BotShutdownSpec, BotShutdownStep } from './bot-shutdown.types';

/**
 * Общий срок остановки, мс. `kill_timeout` бота в `pm2.config.cjs` — больше:
 * иначе pm2 убьёт процесс раньше записи о брошенном.
 */
export const SHUTDOWN_DEADLINE_MS = 65_000;

/**
 * Дубль сигнала, мс: обёртки запуска (`bun run`) пересылают его второй раз,
 * одиночный Ctrl+C доходит дважды. Позже — осознанный повтор.
 */
const DUPLICATE_MS = 2_000;

/**
 * Остановка бота по сигналу: закрыть приём, дождаться начатого в общем сроке,
 * закрыть беседы, дописать счёт агента, выйти. Приём — первым: иначе новые
 * апдейты не дали бы начатому кончиться; за ним агент: ответ на вопрос в
 * очереди долог. Реакции — после заданий и обработок: их события ещё должны
 * дойти. Сбой шага не отменяет следующих; срок вышел — выход с записью о
 * брошенном. Повторный сигнал — немедленный выход.
 */
export class BotShutdown {
  private startedAt: number | undefined;
  /** Шаг, на котором остановка сейчас. */
  private current = '';

  constructor(private readonly spec: BotShutdownSpec) {}

  /** Сигнал процессу: первый начинает остановку, поздний повтор её обрывает. */
  async signal(name: string): Promise<void> {
    const { logger, now, exit } = this.spec;
    if (this.startedAt !== undefined) {
      this.repeated(name, now() - this.startedAt);
      return;
    }
    this.startedAt = now();
    logger.info('main', `Получен ${name} — остановка`);
    if (await this.inTime()) {
      logger.info('main', 'Остановка завершена');
    } else {
      logger.warn(
        'main',
        `Остановка не уложилась в срок, шаг «${this.current}»; ${this.dropped()}`,
      );
    }
    exit(0);
  }

  private repeated(name: string, passed: number): void {
    const { logger, exit } = this.spec;
    if (passed < DUPLICATE_MS) {
      logger.debug('main', `Дубль ${name} — остановка уже идёт`);
      return;
    }
    logger.warn(
      'main',
      `Повторный ${name} — немедленный выход; ${this.dropped()}`,
    );
    exit(1);
  }

  /** Шаги уложились в общий срок. */
  private async inTime(): Promise<boolean> {
    const late = Promise.withResolvers<boolean>();
    const timer = setTimeout(() => late.resolve(false), this.spec.deadlineMs);
    try {
      return await Promise.race([this.drain().then(() => true), late.promise]);
    } finally {
      clearTimeout(timer);
    }
  }

  private async drain(): Promise<void> {
    for (const step of this.steps()) {
      this.current = step.name;
      try {
        await step.run();
      } catch (error) {
        // Текст ошибки сети — адрес Bot API с токеном: в лог только имя
        this.spec.logger.error('main', `Сбой остановки, шаг «${step.name}»`, {
          error: error instanceof Error ? error.name : typeof error,
        });
      }
    }
  }

  private steps(): readonly BotShutdownStep[] {
    const { intake, agent, app, updates, bot } = this.spec;
    return [
      { name: 'приём апдейтов', run: intake },
      // Начатый ответ дозвонится; вопросы за ним в очереди минуту не ждут.
      { name: 'вопросы агенту', run: async () => agent.stop() },
      { name: 'задания', run: () => app.stop() },
      { name: 'начатые обработки', run: () => updates.settled() },
      // До бесед: пока они открыты, реакция ещё может сообщить человеку.
      { name: 'реакции', run: () => app.unsubscribe() },
      { name: 'беседы', run: () => bot.close() },
      // Последним: начатые ответы ещё меняли счёт.
      { name: 'счёт агента', run: () => app.settled() },
    ];
  }

  private dropped(): string {
    return `брошено обработок: ${this.spec.updates.pending}`;
  }
}
