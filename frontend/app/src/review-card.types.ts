import type { GetStreamMembersUcDef } from '@o-scl/domain/stream/contract';
import type { OutputOf } from 'dmg-core';

/** Студент потока из `getStreamMembers` — для статуса одногруппника. */
export type StreamMember = NonNullable<
  OutputOf<typeof GetStreamMembersUcDef>
>['students'][number];

/** Поток повода: название и старт — из `getStream` или `listStreams`. */
export type OccasionStream = {
  readonly title: string;
  readonly startDate: number;
};
