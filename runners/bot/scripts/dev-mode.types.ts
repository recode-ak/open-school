import type { Timestamp } from 'dmg-core';
import type { Clock, Logger } from 'dmg-core/app';

/** Что нужно dev-режиму бота от точки входа. */
export type DevModeSpec = {
  /** id Telegram dev-аккаунта. */
  readonly dev: number;
  /** Каталог данных: в нём `world.json` тестового мира. */
  readonly dbDir: string;
  /** Зона школы (IANA): в ней задаётся и показывается время. */
  readonly zone: string;
  readonly logger: Logger;
  /** Догон заданий после перевода часов; `before` — момент до перевода. */
  readonly onShift: (before: Timestamp) => void | Promise<void>;
  /** Системные часы без сдвига; нет — `Date.now`. */
  readonly now?: Clock;
};
