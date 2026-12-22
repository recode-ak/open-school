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
import { type UserDirectChannel, type UserRole, UserState } from './user.state';
import { USER_NAME_DEFAULT, UserName } from './user-name';

/**
 * Def агрегата пользователя: жизненного цикла нет, событий нет (потребителей
 * нет, MAN-06).
 */
export const UserArDef = AggregateDef.define({
  name: 'user',
  label: 'Пользователь',
  description: 'Учётная запись пользователя школы: профиль и роли.',
  state: UserState,
  events: {},
  errors: UserErrors,
});

/**
 * Учётная запись наружу — себе, системе и администратору: всё, кроме номера и
 * ника Telegram. Кто человек в Telegram — `telegram()`.
 */
export const UserView = v.omit(UserState, ['telegramId', 'nick']);

export type UserView = v.InferOutput<typeof UserView>;

/**
 * Человек для чужих глаз: поля показа и дата регистрации. Роли и зона — в
 * учётной записи (`UserView`), ник — операция `getTelegramNicks`.
 */
export const UserPublicView = v.pick(UserState, [
  'uuid',
  'name',
  'nameSource',
  'directChannel',
  'createdAt',
]);

export type UserPublicView = v.InferOutput<typeof UserPublicView>;

/** Кто человек в Telegram: номер и ник; ника может не быть. */
export type UserTelegram = Pick<UserState, 'telegramId' | 'nick'>;

/** Вход создания: имя и ник — сырые, из Telegram. Роль — всегда гость. */
export type CreateUser = {
  uuid: string;
  telegramId: number;
  name?: string | undefined;
  nick?: string | undefined;
};

/**
 * Агрегат User — учётная запись и её роли.
 *
 * Новый пользователь — гость; роли добавляются и снимаются идемпотентно, без
 * роли пользователь не остаётся (возвращается `GUEST`).
 */
export class UserAr extends Aggregate<typeof UserArDef, UserView> {
  private constructor(state: UserState) {
    super(UserArDef, state);
  }

  /**
   * Новый гость: роль `GUEST`, личный канал открыт — регистрация и есть личное
   * обращение к боту. Пригодное имя — очищенное, без `nameSource`; непригодное
   * или нет — «Без имени» и `nameSource: 'default'`. Пустой ник не пишется.
   */
  static create(input: CreateUser, at: Timestamp): Result<UserAr, never> {
    const parsed = v.safeParse(UserName, input.name ?? '');
    const nick = input.nick?.trim();
    const state: UserState = {
      ...UserAr.newState(input.uuid, at),
      name: parsed.success ? parsed.output : USER_NAME_DEFAULT,
      telegramId: input.telegramId,
      roles: ['GUEST'],
      directChannel: 'open',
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

  /** Есть ли у пользователя роль. */
  hasRole(role: UserRole): boolean {
    return this.state.roles?.includes(role) ?? false;
  }

  /** Администратор платформы: признак `admin` или прежняя роль `ADMIN`. */
  isAdmin(): boolean {
    return this.state.admin === true || this.hasRole('ADMIN');
  }

  /** Учётная запись: собирается явно, необязательные поля — только если есть. */
  override view(): UserView {
    const {
      uuid,
      name,
      nameSource,
      roles,
      admin,
      timeZone,
      directChannel,
      createdAt,
      updatedAt,
      version,
    } = this.state;
    return {
      uuid,
      name,
      ...(nameSource === undefined ? {} : { nameSource }),
      ...(roles === undefined ? {} : { roles: [...roles] }),
      ...(admin === undefined ? {} : { admin }),
      ...(timeZone === undefined ? {} : { timeZone }),
      ...(directChannel === undefined ? {} : { directChannel }),
      createdAt,
      updatedAt,
      version,
    };
  }

  /** Публичный вид: собирается явно, необязательные поля — только если есть. */
  publicView(): UserPublicView {
    const { uuid, name, nameSource, directChannel, createdAt } = this.state;
    return {
      uuid,
      name,
      ...(nameSource === undefined ? {} : { nameSource }),
      ...(directChannel === undefined ? {} : { directChannel }),
      createdAt,
    };
  }

  /** Номер и ник — операциям о Telegram; нет ника — нет и ключа. */
  telegram(): UserTelegram {
    const { telegramId, nick } = this.state;
    return { telegramId, ...(nick === undefined ? {} : { nick }) };
  }

  // ── Мутации ──

  /** Добавление роли; роль уже есть — ничего не меняется. */
  addRole(role: UserRole, at: Timestamp): Result<void, never> {
    if (this.hasRole(role)) return ok();
    return this.change(at, (draft) => {
      draft.roles = [...(draft.roles ?? []), role];
      return ok();
    });
  }

  /**
   * Снятие роли; роли нет — ничего не меняется. Последняя снятая роль
   * оставляет `GUEST` — без роли пользователь не остаётся. `ADMIN` — то же,
   * что `revokeAdmin`: иначе остался бы признак `admin`.
   */
  removeRole(role: UserRole, at: Timestamp): Result<void, never> {
    if (role === 'ADMIN') return this.revokeAdmin(at);
    if (!this.hasRole(role)) return ok();
    return this.change(at, (draft) => {
      draft.roles = this.rolesWithout(role);
      return ok();
    });
  }

  /** Назначение администратором; признак уже есть — без изменений. */
  grantAdmin(at: Timestamp): Result<void, never> {
    if (this.state.admin === true) return ok();
    return this.change(at, (draft) => {
      draft.admin = true;
      return ok();
    });
  }

  /** Снятие администратора обоими видами: признак и прежняя роль `ADMIN`. */
  revokeAdmin(at: Timestamp): Result<void, never> {
    if (!this.isAdmin()) return ok();
    return this.change(at, (draft) => {
      delete draft.admin;
      if (draft.roles !== undefined) draft.roles = this.rolesWithout('ADMIN');
      return ok();
    });
  }

  /** Роли без этой; ни одной не осталось — `GUEST`. */
  private rolesWithout(role: UserRole): UserRole[] {
    const rest = (this.state.roles ?? []).filter((mine) => mine !== role);
    return rest.length === 0 ? ['GUEST'] : rest;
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

  /** Признак личного канала от самого человека; тот же — без изменений. */
  setDirectChannel(
    channel: UserDirectChannel,
    at: Timestamp,
  ): Result<void, never> {
    if (this.state.directChannel === channel) return ok();
    return this.change(at, (draft) => {
      draft.directChannel = channel;
      return ok();
    });
  }
}
