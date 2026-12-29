import { TEST_SCHOOL } from '@o-scl/assembly';
import { DerivedPolisIds } from '@o-scl/assembly/testing';
import {
  ListTasksUcDef,
  ProjectsModuleDef,
} from '@o-scl/domain/projects/contract';
import { GuestCaller } from 'dmg-core';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { StreamTaskRow } from './stream-tasks-of.types';
import type { TestApp } from './test-app';

/**
 * Задачи вида `kind` потока `streamId`, как их хранит polis, — и закрытые
 * тоже: `state` закрытой — её исход.
 */
export async function streamTasksOf(
  { apiApp }: TestApp,
  streamId: string,
  kind: string,
): Promise<StreamTaskRow[]> {
  const { polisId } = new DerivedPolisIds(TEST_SCHOOL.polis.id, streamId);
  const tasks = expectOk(
    await apiApp.dispatch(
      ProjectsModuleDef,
      ListTasksUcDef.command({ polisId }),
      new GuestCaller(),
      testTrace(),
    ),
  );
  return tasks.flatMap(({ taskId, state, app }) =>
    app?.kind === kind ? [{ taskId, key: app.key, state }] : [],
  );
}
