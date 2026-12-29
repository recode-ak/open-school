import { OpenSchoolAppDef } from '@o-scl/domain';
import {
  CreateStreamTopicErDef,
  MarkStreamTopicFinishedErDef,
} from '@o-scl/domain/stream/contract';
import type { AnyModuleDef, AnyUseCaseDef } from 'dmg-core';
import { OpenSchoolBotUiAppDef } from '../runners/bot/src/ui/open-school-bot.ui-app';
import { OPEN_SCHOOL_STUDENT_GROUP_COMMUNITY } from '../runners/bot/src/ui/open-school-student-group.community';

/**
 * Реакция домена в виде, нужном для замыкания: на что реагирует и что
 * публикует — сама или командами, которые вызывает (`calls`).
 */
type Reaction = {
  readonly on: readonly string[];
  readonly emits: readonly string[];
};

/**
 * Команды, чей эффект в Telegram делает только бот. Ручной вызов (`call-app.ts`)
 * собирает приложение без бота: уведомлений, реакций сообщества и слота тем
 * в нём нет. Команда из скрипта записала бы домен, а Telegram-половина не
 * случилась бы: `createStream` — поток без темы навсегда, `completeStream` —
 * без `🏁` и предупреждений, а через срок ночной Job бота молча удалит тему и
 * исключит выпускников.
 *
 * Признак — событие: команда опасна, если её событие (сразу или через
 * цепочку реакций домена) доходит до того, что исполняет только бот. Список
 * событий собирается из самого приложения UI, поэтому новое уведомление или
 * реакция попадает под запрет без правки этого файла.
 */
export class BotOnlyCommands {
  readonly #botEvents: ReadonlySet<string>;
  readonly #reactions: readonly Reaction[];

  constructor(botEvents: Iterable<string>, reactions: readonly Reaction[]) {
    this.#botEvents = new Set(botEvents);
    this.#reactions = reactions;
  }

  /** Состав для бота Open School: уведомления, сообщество, темы потока. */
  static openSchool(): BotOnlyCommands {
    const botEvents = [
      ...OpenSchoolBotUiAppDef.notifications.map((n) => n.event.name),
      ...(OPEN_SCHOOL_STUDENT_GROUP_COMMUNITY.reactions ?? []).map(
        (r) => r.event.name,
      ),
      // Реакции домена с портом тем: порт привязывает только сборка бота.
      ...[CreateStreamTopicErDef, MarkStreamTopicFinishedErDef].flatMap((er) =>
        er.on.map((e) => e.name),
      ),
    ];
    return new BotOnlyCommands(
      botEvents,
      BotOnlyCommands.#reactionsOf(OpenSchoolAppDef.modules),
    );
  }

  static #reactionsOf(modules: readonly AnyModuleDef[]): Reaction[] {
    return modules.flatMap((module) =>
      module.reactions.map((er) => ({
        on: er.on.map((e) => e.name),
        emits: [
          ...er.emits.map((e) => e.name),
          ...er.calls.flatMap((uc) => BotOnlyCommands.#emitsOf(uc)),
        ],
      })),
    );
  }

  /** События команды и тех, кого она зовёт: дело в polis открывает не она сама. */
  static #emitsOf(uc: AnyUseCaseDef): string[] {
    return [
      ...uc.emits.map((e) => e.name),
      ...uc.calls.flatMap((it) => BotOnlyCommands.#emitsOf(it)),
    ];
  }

  /** Событие бота, до которого доходит команда, или `undefined` — команда безопасна. */
  botEventOf(uc: AnyUseCaseDef): string | undefined {
    return this.botEventsOf(uc)[0];
  }

  /** Все события бота, до которых доходит команда (в том числе через цепочку реакций). */
  botEventsOf(uc: AnyUseCaseDef): string[] {
    const reached = new Set(BotOnlyCommands.#emitsOf(uc));
    let grown = true;
    while (grown) {
      grown = false;
      for (const er of this.#reactions) {
        if (!er.on.some((name) => reached.has(name))) continue;
        for (const name of er.emits) {
          if (reached.has(name)) continue;
          reached.add(name);
          grown = true;
        }
      }
    }
    return [...reached].filter((name) => this.#botEvents.has(name));
  }
}
