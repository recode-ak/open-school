import type { AppTask } from '@o-scl/domain/projects/contract';
import type { DomainError } from 'dmg-core';
import type { ActPolisPort } from '../polis/act-polis.types';
import type { StreamDeps } from '../stream.module';

/** Чем задание или реакция узнаёт, какие потоки пора завершить. */
export type CompletableTasksPort = Pick<ActPolisPort, 'op' | 'trace'> & {
  readonly deps: Pick<
    StreamDeps,
    'app' | 'facades' | 'students' | 'polis' | 'schoolZone'
  >;
};

/** Поток, задач полиса которого не прочитать. */
export type UnreadStream = {
  readonly streamId: string;
  readonly error: DomainError;
};

/** Что ждёт — и потоки, о которых это неизвестно. */
export type StreamsWaiting = {
  readonly tasks: readonly AppTask[];
  readonly unread: readonly UnreadStream[];
};
