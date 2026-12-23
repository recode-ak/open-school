import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';

/** Роли платформы: выдаёт модератор, в списках школы их нет. */
export const MemberRoleName = F.picklist(
  ['AUTHOR', 'MODERATOR'],
  'Роль платформы: AUTHOR — автор контента; MODERATOR — модератор Open School',
);

export type MemberRole = v.InferOutput<typeof MemberRoleName>;

/**
 * Личный канал бота: `open` — человек писал боту в личку, `blocked` — писать
 * нельзя: заблокировал бота или не открывал его после переезда на новый бот;
 * снимается первым его нажатием.
 */
export const MemberDirectChannelName = F.picklist(
  ['open', 'blocked'],
  'Можно ли писать человеку в личку бота: open — да; blocked — нет: бот заблокирован или не открыт. Нет поля — неизвестно, считается open',
);

export type MemberDirectChannel = v.InferOutput<typeof MemberDirectChannelName>;

/** Entity участника — единственное место структуры состояния; uuid — uuid человека. */
export const MemberState = v.object({
  ...BaseEntityFields,
  roles: v.pipe(
    v.array(MemberRoleName),
    v.description('Роли платформы в порядке выдачи; пусто — ролей нет'),
  ),
  /** Нет поля — неизвестно, считается `open`. */
  directChannel: v.optional(MemberDirectChannelName),
});

export type MemberState = v.InferOutput<typeof MemberState>;
