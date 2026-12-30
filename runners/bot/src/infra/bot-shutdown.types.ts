import type { Logger } from 'dmg-core/app';

/** Что `BotShutdown` останавливает и чем пользуется. */
export type BotShutdownSpec = {
  /** Закрывает приём: новых апдейтов нет, начатые запросы доведены. */
  readonly intake: () => Promise<void>;
  /** Модель агента: после `stop()` новых вопросов не берёт. */
  readonly agent: { stop(): void };
  /**
   * Приложение: `stop()` — задания по расписанию, `unsubscribe()` — реакции
   * модулей с ожиданием начатых, `settled()` дописывает счёт агента.
   */
  readonly app: {
    stop(): Promise<void>;
    unsubscribe(): Promise<void>;
    settled(): Promise<void>;
  };
  /** Приём апдейтов: счёт принятого и ожидание его конца. */
  readonly updates: {
    /** Сколько принятых апдейтов ещё не закончено. */
    readonly pending: number;
    settled(): Promise<void>;
  };
  /** Беседы и уведомления. */
  readonly bot: { close(): Promise<void> };
  readonly logger: Logger;
  readonly exit: (code: number) => void;
  /** Текущее время, мс. */
  readonly now: () => number;
  /** Общий срок остановки от первого сигнала, мс. */
  readonly deadlineMs: number;
};

/** Шаг остановки; `name` — для лога. */
export type BotShutdownStep = {
  readonly name: string;
  readonly run: () => Promise<void>;
};
