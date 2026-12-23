import type {
  GetCoursesStartingWithModuleUcDef,
  GetSameModulesUcDef,
} from '@o-scl/domain/course/contract';
import type { GetStreamPresenceUcDef } from '@o-scl/domain/stream/contract';
import type { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import type { InputOf, OutputOf } from 'dmg-core';
import type { WishAr } from './wish/wish.ar';

/**
 * Раунд 1: вопросы к модулю курсов — готовые входы его UC. Вопроса нет,
 * если спрашивать не о чем: вызывающий не обращается к курсу.
 */
export type InvitationMatchQuestion = {
  readonly courses?: InputOf<typeof GetCoursesStartingWithModuleUcDef>;
  readonly modules?: InputOf<typeof GetSameModulesUcDef>;
};

/** Ответы курсов на `InvitationMatchQuestion`: на заданные вопросы. */
export type InvitationMatchAnswer = {
  readonly courses?: OutputOf<typeof GetCoursesStartingWithModuleUcDef>;
  readonly modules?: OutputOf<typeof GetSameModulesUcDef>;
};

/**
 * Раунд 2: вопросы о потоке и людях — готовые входы UC потоков и
 * пользователей. Задаются вместе и только если есть совпавшие желания.
 */
export type InvitationReachQuestion = {
  readonly stream?: InputOf<typeof GetStreamPresenceUcDef>;
  readonly people?: InputOf<typeof GetUsersByIdsUcDef>;
};

/** Ответы потоков и пользователей на `InvitationReachQuestion`. */
export type InvitationReachAnswer = {
  readonly stream?: OutputOf<typeof GetStreamPresenceUcDef>;
  readonly people?: OutputOf<typeof GetUsersByIdsUcDef>;
};

/**
 * Итог приглашения: приглашённые желания (их регистрирует вызывающий) и кого
 * не позвали — для предупреждения в логе: `unreachable` модуль `user` не
 * знает, `unavailable` — сервис людей молчал.
 */
export type InvitationOutcome = {
  readonly invited: readonly WishAr[];
  readonly unreachable: readonly string[];
  readonly unavailable: readonly string[];
};
