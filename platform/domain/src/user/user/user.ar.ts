import type { TimeZoneVo } from '@o-scl/kernel';
import {
  Aggregate,
  AggregateDef,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import * as v from 'valibot';
import { UserErrors } from './user.errors';
import { UserState } from './user.state';
import { USER_NAME_DEFAULT, UserName } from './user-name';

/**
 * Def агрегата пользователя: жизненного цикла нет, событий нет (потребителей
 * нет, MAN-06).
 */
export const UserArDef = AggregateDef.define({
  name: 'user',
  label: 'Пользователь',
  description: 'Человек: имя, часовой пояс и вход через Telegram.',
  state: UserState,
  events: {},
  errors: UserErrors,
});

/** Человек, каким его видят приложения, — без версии и дня правки записи. */
export const UserView = v.pick(UserState, [
  'uuid',
  'name',
  'nameSource',
  'telegramId',
  'nick',
  'timeZone',
  'createdAt',
]);

export type UserView = v.InferOutput<typeof UserView>;

/** Вход создания: имя и ник — сырые, из Telegram. */
export type CreateUser = {
  uuid: string;
  telegramId: number;
  name?: string | undefined;
  nick?: string | undefined;
};

/**
 * Агрегат User — учётная запись: имя, зона, вход через Telegram. Роли и личка
 * бота — не здесь, а в модуле `member`.
 */
export class UserAr extends Aggregate<typeof UserArDef, UserView> {
  private constructor(state: UserState) {
    super(UserArDef, state);
  }

  /**
   * Новый человек. Пригодное имя — очищенное, без
   * `nameSource`; непригодное или нет — «Без имени» и `nameSource: 'default'`.
   * Пустой ник не пишется.
   */
  static create(input: CreateUser, at: Timestamp): Result<UserAr, never> {
    const parsed = v.safeParse(UserName, input.name ?? '');
    const nick = input.nick?.trim();
    const state: UserState = {
      ...UserAr.newState(input.uuid, at),
      name: parsed.success ? parsed.output : USER_NAME_DEFAULT,
      telegramId: input.telegramId,
    };
    if (!parsed.success) state.nameSource = 'default';
    if (nick !== undefined && nick !== '') {
      state.nick = nick;
    }
    return ok(new UserAr(state));
  }

  /** Восстановление из хранилища — запись разобрана `UserArDef.state`. */
  static restore(snapshot: UserState): UserAr {
    return new UserAr(snapshot);
  }

  // ── Вопросы ──

  /** Человек: собирается явно, необязательные поля — только если есть. */
  override view(): UserView {
    const { uuid, name, nameSource, telegramId, nick, timeZone, createdAt } =
      this.state;
    return {
      uuid,
      name,
      ...(nameSource === undefined ? {} : { nameSource }),
      telegramId,
      ...(nick === undefined ? {} : { nick }),
      ...(timeZone === undefined ? {} : { timeZone }),
      createdAt,
    };
  }

  // ── Мутации ──

  /**
   * Имя, заданное человеком: приходит очищенным схемой `UserName` входа UC,
   * источник — `given`. То же имя при `given` — без изменений.
   */
  rename(name: string, at: Timestamp): Result<void, never> {
    if (this.state.name === name && this.state.nameSource === 'given') {
      return ok();
    }
    return this.change(at, (draft) => {
      draft.name = name;
      draft.nameSource = 'given';
      return ok();
    });
  }

  /** Часовая зона; `undefined` — сброс к зоне школы (ключ убирается). Та же — без изменений. */
  setTimeZone(
    timeZone: TimeZoneVo | undefined,
    at: Timestamp,
  ): Result<void, never> {
    if (this.state.timeZone === timeZone) return ok();
    return this.change(at, (draft) => {
      if (timeZone === undefined) delete draft.timeZone;
      else draft.timeZone = timeZone;
      return ok();
    });
  }

  /**
   * Ник из Telegram: края обрезаются, пустой или нет — ник снят. Сравнение
   * точное (смена регистра — изменение); тот же — без изменений.
   */
  syncNick(nick: string | undefined, at: Timestamp): Result<void, never> {
    const trimmed = nick?.trim();
    const next = trimmed === '' ? undefined : trimmed;
    if (this.state.nick === next) return ok();
    return this.change(at, (draft) => {
      if (next === undefined) delete draft.nick;
      else draft.nick = next;
      return ok();
    });
  }
}
