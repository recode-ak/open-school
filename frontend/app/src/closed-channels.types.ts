import type { ListClosedChannelsUcDef } from '@o-scl/domain/member/contract';
import type { ReadPort } from 'dmg-ui';

/** Порт чтения закрытых личек: подходит экрану, у которого `listClosedChannels` в `reads`. */
export type ClosedChannelsRead = ReadPort<{
  readonly reads: readonly [typeof ListClosedChannelsUcDef];
}>;
