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
  description:
    'Учётная запись пользователя: профиль, вход через Telegram и признак администратора.',
  state: UserState,
  events: {},
  errors: UserErrors,
});

/**
 * Учётная запись наружу — себе, системе и администратору: без номера и ника
 * Telegram и без версии записи. Кто человек в Telegram — `telegram()`.
 */
export const UserView = v.pick(UserState, [
  'uuid',
  'name',
  'nameSource',
  'timeZone',
  'admin',
  'createdAt',
]);

export type UserView = v.InferOutput<typeof UserView>;

/**
 * Человек для чужих глаз: поля показа и дата регистрации. Зона и признак
 * администратора — в учётной записи (`UserView`), ник — операция
 * `getTelegramNicks`.
 */
export const UserPublicView = v.pick(UserState, [
  'uuid',
  'name',
  'nameSource',
  'createdAt',
]);

export type UserPublicView = v.InferOutput<typeof UserPublicView>;

/** Кто человек в Telegram: номер и ник; ника может не быть. */
export type UserTelegram = Pick<UserState, 'telegramId' | 'nick'>;

/** Вход создания: имя и ник — сырые, из Telegram. */
export type CreateUser = {
  uuid: string;
  telegramId: number;
  name?: string | undefined;
  nick?: string | undefined;
};

/**
 * Агрегат User — учётная запись: имя, зона, вход через Telegram, администратор
 * ли человек. Роли приложения и личка бота — не здесь, а в модуле `member`.
 */
export class UserAr extends Aggregate<typeof UserArDef, UserView> {
  private constructor(state: UserState) {
    super(UserArDef, state);
  }

  /**
   * Новый человек, не администратор. Пригодное имя — очищенное, без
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

  /** Администратор платформы. */
  isAdmin(): boolean {
    return this.state.admin === true;
  }

  /** Учётная запись: собирается явно, необязательные поля — только если есть. */
  override view(): UserView {
    const { timeZone, admin } = this.state;
    return {
      ...this.publicView(),
      ...(timeZone === undefined ? {} : { timeZone }),
      ...(admin === undefined ? {} : { admin }),
    };
  }

  /** Публичный вид: собирается явно, необязательные поля — только если есть. */
  publicView(): UserPublicView {
    const { uuid, name, nameSource, createdAt } = this.state;
    return {
      uuid,
      name,
      ...(nameSource === undefined ? {} : { nameSource }),
      createdAt,
    };
  }

  /** Номер и ник — операциям о Telegram; нет ника — нет и ключа. */
  telegram(): UserTelegram {
    const { telegramId, nick } = this.state;
    return { telegramId, ...(nick === undefined ? {} : { nick }) };
  }

  // ── Мутации ──

  /** Назначение администратором; уже администратор — без изменений. */
  grantAdmin(at: Timestamp): Result<void, never> {
    if (this.isAdmin()) return ok();
    return this.change(at, (draft) => {
      draft.admin = true;
      return ok();
    });
  }

  /** Снятие администратора; не администратор — без изменений. */
  revokeAdmin(at: Timestamp): Result<void, never> {
    if (!this.isAdmin()) return ok();
    return this.change(at, (draft) => {
      delete draft.admin;
      return ok();
    });
  }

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
