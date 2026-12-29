import type { WorldDefinition } from '../../runners/bot/tests/worlds';
import type { Route } from './outbound';
import type { PolisGate } from './polis-gate';

/** Исходник сервиса: тег версии или, пока её не выпустили, коммит. */
export type SourceSpec = {
  readonly name: string;
  readonly address: string;
  readonly rev: string;
  readonly isTag: boolean;
};

/** Сервисы мира, которые можно остановить и поднять посреди прогона. */
export type WorldService = 'polis' | 'users' | 'bus';

/** Кто в школе ментор и организатор: в production списки зашиты в код бота. */
export type SchoolStaff = {
  readonly mentors: readonly string[];
  readonly organizers: readonly string[];
};

/** Каким запустить бота мира. */
export type WorldBot = {
  /** `production` — как на сервере; `development` — персоны и `/clock`. */
  readonly mode: 'production' | 'development';
  /** Токен, группы и всё, что знает только этот бот. */
  readonly env: Readonly<Record<string, string>>;
  /** Пустить в сеть: только боту живого мира, он ходит в настоящий Telegram. */
  readonly isOnline: boolean;
  /** Куда вести его вместо Telegram, когда в сеть он не ходит. */
  readonly route?: Route;
};

export type FullWorldSpec = {
  readonly world: WorldDefinition;
  readonly staff: SchoolStaff;
  readonly bot: WorldBot;
  /** Каталоги исходников сервисов. */
  readonly sources: { readonly polis: string; readonly users: string };
  /** Каталог мира: файлы, логи, часы. */
  readonly root: string;
  /**
   * Ближайший день недели (0 — воскресенье) и время школы, с которых мир
   * начинается: сегодняшний не в счёт; нет — сейчас.
   */
  readonly start?: { readonly weekday: number; readonly time: string };
  /** Дверь, через которую бот ходит в polis; нет — прямо. */
  readonly gate?: PolisGate;
  /** Просьба остановиться: процессы гаснут, новые не поднимаются. */
  readonly signal: AbortSignal;
  readonly say: (text: string) => void;
};

/** Человек мира глазами Telegram. */
export type StagePerson = { readonly telegram: number; readonly name: string };

/** Вызов Bot API: метод и параметры как пришли. */
export type BotApiSide = (
  method: string,
  params: Record<string, unknown>,
) => Promise<unknown>;

/** Адрес управления живым миром: его пишет `world:live`, читает `world:restart`. */
export type LiveWorldFile = { readonly url: string; readonly pid: number };
