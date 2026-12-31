import type { Timestamp } from 'dmg-core';
import type { AgentModel } from 'dmg-core/agent/app';
import type {
  TelegramPerson,
  TelegramPersonData,
  TelegramWorld,
} from 'dmg-ui/tg-bot/testing';
import type { WorldDefinition } from '../worlds';
import type { TestApp } from './test-app';

/**
 * Человек мира: имя и id Telegram; `uuid` — запись мира данных, у гостя теста
 * её нет, и `person.uuid` — `testUuid(ключ)`.
 */
export type SchoolPersonData = TelegramPersonData & { readonly uuid?: string };

/** Мир бота школы: `core` — часы и лог, `person(ключ)` — человек, `app` — в `core.app`. */
export type SchoolWorld = TelegramWorld<TestApp, SchoolPersonData>;

/** Собеседник мира. */
export type SchoolPerson = TelegramPerson<SchoolPersonData>;

export type SchoolWorldOptions = {
  /** Мир данных; по умолчанию `core-education`. */
  readonly world?: string | WorldDefinition;
  /** Начальные часы; по умолчанию — якорь мира данных. Часы мира стоят: двигает `world.clock` и `core.setNow`. */
  readonly at?: Timestamp;
  /** Люди теста, которых нет в мире данных: незнакомцы и новички. */
  readonly guests?: Readonly<Record<string, TelegramPersonData>>;
  /**
   * Сервис людей молчит: адрес есть, порт закрыт. Копия бота готова — в ней все
   * люди мира, кроме ключей `missing`.
   */
  readonly silent?: { readonly missing: readonly string[] };
  /**
   * polis молчит: адрес есть, порт закрыт. Потоки и записи студентов в школе
   * есть, а их половину из polis не прочитать. `always` — с самого начала,
   * `after-restart` — после `world.restart()`: экран открыт ещё при живом polis.
   */
  readonly silentPolis?: 'always' | 'after-restart';
  /**
   * polis в памяти, который тест глушит и оживляет посреди сценария: `down`
   * читается при каждом вызове. Бот не перезапускается — экран остаётся открыт.
   * Не вместе с `silentPolis`: там у школы сервис, а не память.
   */
  readonly polis?: { readonly down: boolean };
  /**
   * Окна и отзывы мира лежат в polis кругами (`ReviewRounds.seed`); без этого
   * кругов у мира нет. Не вместе с `silentPolis: 'always'`.
   */
  readonly rounds?: true;
  /** Администраторы `/log_level`. */
  readonly adminTelegramIds?: readonly number[];
  /** Dev-аккаунт (`DevMode`): `/persona` и `/clock`; человек мира с этим id — в `guests`. */
  readonly dev?: number;
  /** Модель агента; нет — ключа нет, агент отвечает отказом. */
  readonly model?: AgentModel;
};
