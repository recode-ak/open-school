import type { WorldDefinition } from '../../runners/bot/tests/worlds';

/** Исходник сервиса на версии: откуда взять. */
export type SourceSpec = {
  readonly name: string;
  readonly address: string;
  readonly tag: string;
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
};

export type FullWorldSpec = {
  readonly world: WorldDefinition;
  readonly staff: SchoolStaff;
  readonly bot: WorldBot;
  /** Каталоги исходников сервисов. */
  readonly sources: { readonly polis: string; readonly users: string };
  /** Каталог мира: файлы, логи, часы. */
  readonly root: string;
  /** Школьный день и время, с которых мир начинается; нет — сейчас. */
  readonly start?: { readonly days: number; readonly time: string };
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
