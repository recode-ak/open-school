import type { AppTask } from '@o-scl/domain/projects/contract';
import type { DomainError, Result } from 'dmg-core';
import type { ActPolisPort } from '../polis/act-polis.types';
import type { StreamDeps } from '../stream.module';

/** Чем задание сверяет дела потоков. */
export type StreamTaskSyncPort = Pick<ActPolisPort, 'op'> & {
  readonly deps: Pick<
    StreamDeps,
    'app' | 'facades' | 'taskTurns' | 'streams' | 'students'
  >;
};

/** Виды, чьи дела собирают вместе. Не собрали — их дела остаются как есть. */
export type StreamTaskSource = {
  readonly kinds: readonly string[];
  readonly waiting: () => Promise<Result<readonly AppTask[], DomainError>>;
};
