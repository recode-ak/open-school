import { AppTasksFake, TaskTurnsFake } from '@o-scl/domain/projects/testing';
import type { TaskMarkAr } from '@o-scl/domain/task';
import { ModuleFacades } from 'dmg-core/app';
import { TEST_NOW, testAppContext } from 'dmg-core/testing';
import type { TaskDeps } from './task.module';
import { TaskMarkRepoFake } from './task-mark/task-mark.repo.fake';

export const REQUEST = 'stream.groupJoinRequest';
export const OUTCOME = 'stream.outcomeDue';
export const REVIEW = 'peer-review.mentorReview';
export const STALLED = 'stream.studyStalled';
/** Дело, которое человек начал сам. */
export const QUIET = 'wish.questionnaire';

/** Модуль задач с polis в памяти: дела — `polis`, отметки — `marks`. */
export function makeTaskEnv(at = TEST_NOW) {
  const ctx = testAppContext({ at });
  const polis = new AppTasksFake();
  const marks = new TaskMarkRepoFake();
  const taskTurns = new TaskTurnsFake();
  const deps: TaskDeps = {
    app: ctx.app,
    facades: new ModuleFacades([polis.facade]),
    marks,
    kinds: [REQUEST, OUTCOME, REVIEW, STALLED, QUIET],
    selfTouchedKinds: [STALLED],
    quietKinds: [QUIET],
    taskTurns,
  };
  /** Опубликованные события модуля с этим именем. */
  const named = (name: string) =>
    ctx.published
      .filter((e) => e.name === `task.task-mark.${name}`)
      .map((e) => e.payload as Record<string, unknown>);
  /** Когда человеку напоминали о задаче. */
  const remindedAt = async (taskId: string, personId: string) =>
    (
      (await marks.findOne(taskId, personId)) as TaskMarkAr | undefined
    )?.remindedAt();
  return { ctx, polis, marks, taskTurns, deps, named, remindedAt };
}

export type TaskEnv = ReturnType<typeof makeTaskEnv>;
