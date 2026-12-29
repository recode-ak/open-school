import type { ActPolisPort } from '../polis/act-polis.types';
import type { StreamDeps } from '../stream.module';

/** Чем задание или реакция узнаёт, какие потоки пора завершить. */
export type CompletableTasksPort = Pick<ActPolisPort, 'op' | 'trace'> & {
  readonly deps: Pick<
    StreamDeps,
    'app' | 'facades' | 'students' | 'polis' | 'schoolZone'
  >;
};
