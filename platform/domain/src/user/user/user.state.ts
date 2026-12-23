import { TimeZoneVo } from '@o-scl/kernel';
import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';

/** Откуда имя: `default` — подставлено «Без имени», `given` — задал сам человек. */
export const UserNameSourceName = F.picklist(
  ['default', 'given'],
  'Источник имени: default — имя по умолчанию, временное; given — задано самим человеком. Нет поля — имя из Telegram, пригодное',
);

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
 * читаются: нет `updatedAt` → `createdAt`, нет `version` → 0 (D-36). Прежний
 * вид с `roles` и `directChannel` — тоже, но без них: прав и лички он не даёт, а
 * писать рядом с ним хранилище отказывается.
 */
export const UserState = v.object({
  ...BaseEntityFields,
  /** Мягкая схема: правило имени (`UserName`) — на вводе, старые записи читаются. */
  name: trimmed('Имя пользователя'),
  telegramId: v.pipe(
    F.int('telegramId пользователя'),
    v.minValue(1, 'telegramId должен быть положительным'),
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
});

export type UserState = v.InferOutput<typeof UserState>;
