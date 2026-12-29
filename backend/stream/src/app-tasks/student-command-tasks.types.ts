import type { StreamAr, StudentAr } from '@o-scl/domain/stream';
import type { ReadonlyAr } from 'dmg-core';
import type { ActPolisPort } from '../polis/act-polis.types';
import type { StreamDeps } from '../stream.module';

/** Чем операция делится с делами своей записи. */
export type StudentCommandTasksPort = ActPolisPort & {
  readonly deps: Pick<StreamDeps, 'app' | 'facades' | 'polis'>;
};

/** Перемена записи: какой была и какой стала; новой прежде не было. */
export type StudentMove = {
  readonly stream: ReadonlyAr<StreamAr>;
  readonly before?: ReadonlyAr<StudentAr> | undefined;
  readonly after: ReadonlyAr<StudentAr>;
  /** Человек, который решил; обход — никто. */
  readonly by: string | undefined;
};
