import type { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import type { ReadPort } from 'dmg-ui';

/** Порт чтения людей: подходит экрану, у которого `getUsersByIds` в `reads`. */
export type PeopleRead = ReadPort<{
  readonly reads: readonly [typeof GetUsersByIdsUcDef];
}>;

/** Отказ чтения людей. */
export type PeopleRefusal = Extract<
  Awaited<ReturnType<PeopleRead>>,
  { readonly ok: false }
>['error'];
