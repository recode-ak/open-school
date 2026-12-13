import type {
  GetGroupInviteUcDef,
  GetStreamUcDef,
} from '@o-scl/domain/stream/contract';

/** Чтения общей части уведомлений о входе: название потока и ссылка в группу. */
export type StreamEntryReads = {
  readonly reads: readonly (
    | typeof GetStreamUcDef
    | typeof GetGroupInviteUcDef
  )[];
};

/** Payload событий о входе студента в поток: события несут `streamId`. */
export type StreamEntryPayload = {
  readonly streamId: string;
};

/**
 * Данные уведомления о входе: название потока и ссылка в группу — каждое,
 * если прочиталось.
 */
export type StreamEntryData = {
  readonly streamTitle?: string;
  readonly inviteUrl?: string;
};
