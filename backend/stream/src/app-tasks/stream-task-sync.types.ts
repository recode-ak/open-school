import type { ActPolisPort } from '../polis/act-polis.types';
import type { StreamDeps } from '../stream.module';

/** Чем задание сверяет дела потоков. */
export type StreamTaskSyncPort = Pick<ActPolisPort, 'op'> & {
  readonly deps: Pick<
    StreamDeps,
    'app' | 'facades' | 'taskTurns' | 'streams' | 'students'
  >;
};
