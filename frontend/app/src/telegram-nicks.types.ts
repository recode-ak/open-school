import type { GetTelegramNicksUcDef } from '@o-scl/domain/user/contract';
import type { ReadPort } from 'dmg-ui';

/** Порт чтения ников: подходит экрану, у которого `getTelegramNicks` в `reads`. */
export type TelegramNicksRead = ReadPort<{
  readonly reads: readonly [typeof GetTelegramNicksUcDef];
}>;
