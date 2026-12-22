import type { EventBus } from 'dmg-core/app';

/** Шина теста, которая умеет ждать реакции: `SettlingBus` или шина мира пакета. */
export type AwaitedBus = EventBus & {
  /** Нет реакций, которых `delivered()` ещё не дождалась. */
  readonly idle: boolean;
  /** Реакции на опубликованное доставлены. */
  delivered(): Promise<void>;
};
