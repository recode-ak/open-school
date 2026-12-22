import { TimeZoneVo } from '@o-scl/kernel';
import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';

/** Роль пользователя. */
export const UserRoleName = F.picklist(
  ['GUEST', 'SUBSCRIBER', 'MENTOR', 'AUTHOR', 'ADMIN'],
  'Роль пользователя',
);

/** Роль пользователя платформы. */
export type UserRole = v.InferOutput<typeof UserRoleName>;

/** Откуда имя: `default` — подставлено «Без имени», `given` — задал сам человек. */
export const UserNameSourceName = F.picklist(
  ['default', 'given'],
  'Источник имени: default — имя по умолчанию, временное; given — задано самим человеком. Нет поля — имя из Telegram, пригодное',
);

/**
 * Личный канал бота: `open` — человек писал боту в личку (регистрация — только
 * оттуда), `blocked` — писать нельзя: заблокировал бота или не открывал его
 * после переезда на новый бот; снимается первым его нажатием.
 */
export const UserDirectChannelName = F.picklist(
  ['open', 'blocked'],
  'Можно ли писать человеку в личку бота: open — да; blocked — нет: бот заблокирован или не открыт. Нет поля — неизвестно, считается open',
);

/** Состояние личного канала бота. */
export type UserDirectChannel = v.InferOutput<typeof UserDirectChannelName>;

/**
 * Текст пользователя: края обрезаются. Описание стоит до преобразования —
 * JSON Schema (`toJsonSchema`) обрывается на первом `transform`.
 */
const trimmed = (label: string) =>
  v.pipe(
    v.string(),
    v.description(label),
    v.transform((value) => value.trim()),
    v.nonEmpty(`${label} не может быть пустым`),
  );

/**
 * Entity пользователя — единственное место структуры состояния. Legacy-записи
 * читаются: нет `updatedAt` → `createdAt`, нет
 * `version` → 0 (D-36).
 */
export const UserState = v.object({
  ...BaseEntityFields,
  /** Мягкая схема: правило имени (`UserName`) — на вводе, старые записи читаются. */
  name: trimmed('Имя пользователя'),
  telegramId: v.pipe(
    F.int('telegramId пользователя'),
    v.minValue(1, 'telegramId должен быть положительным'),
  ),
  /** Прежний вид: уходит, когда роли читает только `member`, а администратора — `admin`. */
  roles: v.optional(
    v.pipe(
      v.array(UserRoleName),
      v.description('Роли пользователя в порядке выдачи'),
      v.minLength(1, 'Пользователь должен иметь хотя бы одну роль'),
    ),
  ),
  /** Нет поля — не администратор. */
  admin: v.optional(
    v.pipe(
      v.literal(true),
      v.description('Администратор платформы; нет поля — не администратор'),
    ),
  ),
  nick: v.optional(trimmed('Ник в Telegram')),
  /** Нет поля — зона школы (старые записи читаются без миграции). */
  timeZone: v.optional(TimeZoneVo),
  /** Нет поля — имя из Telegram, пригодное (старые записи — так же). */
  nameSource: v.optional(UserNameSourceName),
  /** Нет поля — неизвестно (записи до признака), считается `open`. */
  directChannel: v.optional(UserDirectChannelName),
});

export type UserState = v.InferOutput<typeof UserState>;
