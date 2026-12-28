import type { AgentModel } from 'dmg-core/agent/app';
import type { AppMode, Clock, EventBus, Feed, ReplayStore } from 'dmg-core/app';
import type { OpenPolisSource } from 'open-polis/connect';
import type { UsersSource } from 'open-users/connect';
import type { Logger } from './logger';
import type { School } from './school';
/**
 * Окружение приложения open-school (D-50) — простые данные: раннер собирает
 * их из своего конфига, приложение само `process.env` не читает (ARC-09).
 */
export type OpenSchoolAppEnv = {
  readonly mode: AppMode;
  /** Каталог данных: репозитории — `<dbDir>/…`, лог операций — `<dbDir>/oplog`. */
  readonly dbDir: string;
  /** Откуда люди: сервис или файл каталога — `usersSource`. */
  readonly users: UsersSource;
  /** Где полисы и проекты: сервис или память — `polisSource`. */
  readonly openPolis: OpenPolisSource;
  /**
   * Шина, откуда приходят вести polis о делах школы. Читает её один процесс —
   * бот: у остальных её нет. В production с сервисом polis бот без неё не
   * запустится (`loadConfig`).
   */
  readonly feed?: Feed;
  /** Группа сообщества школы. */
  readonly communityGroup: { readonly id: number; readonly url: string };
  /** Группа студентов школы. */
  readonly studentGroup: { readonly id: number; readonly inviteUrl: string };
  /** Отсев повторов команд DMG (D-56); не задан — в памяти процесса. Бот — файловый `<dbDir>/replay`. */
  readonly replay?: ReplayStore;
  /** Ключ модели агента; не задан — агент отвечает отказом, остальное работает. */
  readonly agent?: { readonly apiKey: string };
};

/**
 * Подмена портов — для тестов и встраивания. Не задан — боевой:
 * `ConsoleLogger`, своя шина `InProcEventBus`, история прогонов в `<dbDir>/jobs/last-runs.json`,
 * задержка первого прогона задания по умолчанию пакета (D-71).
 */
export type OpenSchoolAppPorts = {
  readonly logger?: Logger;
  /** Списки школы для тестов, скриптов и бота вне production (ручная проверка, `schoolListsOf` бота); в production порт — исключение. */
  readonly school?: {
    readonly mentors?: readonly string[];
    readonly organizers?: readonly string[];
    readonly polis?: School['polis'];
  };
  /** Шина событий для тестов: мир ждёт доставку реакций без пауз; в production порт — исключение. Не задана — своя `InProcEventBus`. */
  readonly eventBus?: EventBus;
  /** Часы приложения — тестового мира и dev-режима (`/clock`); в production порт — исключение. Не заданы — `appClock`. */
  readonly clock?: Clock;
  /** Модель агента для тестов; в production порт — исключение. Не задана — DeepSeek по ключу `env.agent`. */
  readonly model?: AgentModel;
  /**
   * Сообщение администраторам: расход агента. `true` — дошло хотя бы одному.
   * Не задан — баланс и отчёт не проверяются, при старте `warn`.
   */
  readonly notifyAdmins?: (text: string) => Promise<boolean>;
  /** Задержка первого прогона задания после `start()`, мс (D-71). */
  readonly jobStartDelayMs?: number;
};

/**
 * Глобальные зависимости уровня приложения open-school (D-50): логгер, режим,
 * шина DMG и школа. Содержит `School` — сущность, которой живут UI, бот и скрипты.
 */
export type OpenSchoolAppResolver = {
  readonly logger: Logger;
  readonly mode: AppMode;
  /** Шина DMG — та же, на которой работает `apiApp`. */
  readonly eventBus: EventBus;
  readonly school: School;
};
