import type { UserView } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import * as v from 'valibot';

/** Источники имени из записи человека: `default` — временное, `given` — задал сам. */
const NAME_SOURCES = [
  'default',
  'given',
] as const satisfies readonly NonNullable<UserView['nameSource']>[];

/**
 * Человек в строке экрана: идентификатор, имя, ник и источник имени — то,
 * что нужно, чтобы показать имя и связаться (`ContactLinks`). Экраны кладут его в свои данные как есть;
 * Telegram-идентификатор и роли сюда не идут.
 */
export const PersonVo = v.object({
  uuid: F.uuid('человека'),
  name: v.pipe(
    v.string(),
    v.description('Имя человека; временное — имя по умолчанию записи'),
  ),
  nick: v.pipe(
    v.optional(v.string()),
    v.description('Ник в Telegram без «@»; нет — ника нет'),
  ),
  nameSource: v.pipe(
    v.optional(v.picklist(NAME_SOURCES)),
    v.description(
      'Источник имени: default — временное, given — задано человеком; нет — имя из Telegram',
    ),
  ),
});

/**
 * Подпись кнопки-ссылки «Группа сообщества» — действие экрана, где у человека
 * без ника допустимого вида есть связь через сообщество школы.
 */
export const COMMUNITY_LINK_LABEL = '👥 Группа сообщества';

/** Группа сообщества школы в примерах входов: адрес связи без ника. */
export const PERSON_EXAMPLE_COMMUNITY = 'https://t.me/+communityInvite';

/** Человек в строке экрана. */
export type PersonVo = v.InferOutput<typeof PersonVo>;

/** Человек без ника — экранам, где его только называют; связь — в его профиле. */
export const NamedPersonVo = v.omit(PersonVo, ['nick']);

/** Человек без ника. */
export type NamedPersonVo = v.InferOutput<typeof NamedPersonVo>;

/**
 * Человек и адрес сообщества школы — то, с чем строится связь с ним
 * (`ContactLinks`): ник — ссылка, без ника — группа сообщества. Входные
 * экраны кладут пару целиком, чтобы не было «человек есть, адреса нет».
 */
export const PersonContactVo = v.object({
  person: PersonVo,
  communityUrl: v.pipe(
    v.string(),
    v.description('Ссылка на группу сообщества школы — связь без ника'),
  ),
});

/** Человек со ссылкой на сообщество. */
export type PersonContactVo = v.InferOutput<typeof PersonContactVo>;

/** Сборка контакта человека для примеров входных экранов: группа сообщества школы. */
export class PersonContactExample {
  private constructor() {}

  /** Контакт человека `person` с группой сообщества примеров. */
  static of(person: PersonVo): PersonContactVo {
    return { person, communityUrl: PERSON_EXAMPLE_COMMUNITY };
  }
}
