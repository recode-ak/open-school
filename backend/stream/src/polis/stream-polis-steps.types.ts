import type { GetModuleTitleUcDef } from '@o-scl/domain/course/contract';
import type { GetParticipantsUcDef } from '@o-scl/domain/polis/contract';
import type {
  AddGoalUcDef,
  CloseAppTaskUcDef,
  ListAppTasksUcDef,
  OpenAppTaskUcDef,
  StartGoalUcDef,
  StopProjectUcDef,
} from '@o-scl/domain/projects/contract';
import type {
  STREAM_POLIS_CALLS,
  STUDENT_POLIS_CALLS,
  StreamPolisStep,
} from '@o-scl/domain/stream';
import type { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import type { Caller, DomainError, InputOf, OutputOf, Result } from 'dmg-core';

type StreamCalls = typeof STREAM_POLIS_CALLS;

/** Операция, которой школа записывает действие в polis, готовит его или сверяет. */
export type ActCall =
  | (typeof STUDENT_POLIS_CALLS)[number]
  | StreamCalls[keyof StreamCalls][number]
  | typeof GetParticipantsUcDef
  | typeof AddGoalUcDef
  | typeof StartGoalUcDef
  | typeof OpenAppTaskUcDef
  | typeof CloseAppTaskUcDef
  | typeof StopProjectUcDef
  | typeof ListAppTasksUcDef
  | typeof GetUsersByIdsUcDef
  | typeof GetModuleTitleUcDef;

/** Вызов от имени операции школы; `caller` нет — от её вызвавшего. */
export type CallPolis = <D extends ActCall>(
  def: D,
  input: InputOf<D>,
  caller?: Caller,
) => Promise<Result<OutputOf<D>, DomainError>>;

/** Как проходить шаги действия. */
export type StepsMode = {
  /**
   * Шаг, с которым действие состоялось; по умолчанию — последний. Такого среди
   * шагов нет — действие уже состоялось.
   */
  readonly decisive?: StreamPolisStep['name'] | undefined;
  /** Действие начато давно: сбой polis на учёбе больше не ждут. */
  readonly skipsFaults?: boolean;
};

/**
 * Что polis не принял после решающего: учёба одного студента — шаг, где
 * отказал, и остальные его шаги, без первого они не имеют смысла, — или одно
 * дело. `startGoal` — один: ход проекта остальным не нужен.
 */
export type SkippedSteps = {
  readonly steps: readonly StreamPolisStep[];
  readonly error: DomainError;
};

/**
 * Чем кончились шаги: сделаны, polis отказал — или не ответил, и записан ли
 * этот шаг, неизвестно. `skipped` есть, если пропущено хоть что-то. `isDecided`
 * — решающий шаг уже записан: действие состоялось, не дослано остальное.
 */
export type StepsOutcome =
  | { readonly kind: 'done'; readonly skipped?: readonly SkippedSteps[] }
  | {
      readonly kind: 'refused' | 'silent';
      readonly step: StreamPolisStep['name'];
      readonly isDecided: boolean;
      /** Что polis принял до него. */
      readonly passed: readonly StreamPolisStep[];
      readonly error: DomainError;
    };
