import type { GetModuleTitleUcDef } from '@o-scl/domain/course/contract';
import type { GetParticipantsUcDef } from '@o-scl/domain/polis/contract';
import type {
  CloseAppTaskUcDef,
  OpenAppTaskUcDef,
  StopProjectUcDef,
} from '@o-scl/domain/projects/contract';
import type {
  STREAM_POLIS_CALLS,
  STUDENT_POLIS_CALLS,
  StreamPolisStep,
} from '@o-scl/domain/stream';
import type { Caller, DomainError, InputOf, OutputOf, Result } from 'dmg-core';

type StreamCalls = typeof STREAM_POLIS_CALLS;

/** Операция, которой школа записывает действие в polis, готовит его или сверяет. */
export type ActCall =
  | (typeof STUDENT_POLIS_CALLS)[number]
  | StreamCalls[keyof StreamCalls][number]
  | typeof GetParticipantsUcDef
  | typeof OpenAppTaskUcDef
  | typeof CloseAppTaskUcDef
  | typeof StopProjectUcDef
  | typeof GetModuleTitleUcDef;

/** Вызов от имени операции школы; `caller` нет — от её вызвавшего. */
export type CallPolis = <D extends ActCall>(
  def: D,
  input: InputOf<D>,
  caller?: Caller,
) => Promise<Result<OutputOf<D>, DomainError>>;

/**
 * Чем кончились шаги: сделаны, polis отказал — или не ответил, и записан ли
 * этот шаг, неизвестно. `isDecided` — решающий шаг уже записан: действие
 * состоялось, не дослано остальное.
 */
export type StepsOutcome =
  | { readonly kind: 'done' }
  | {
      readonly kind: 'refused' | 'silent';
      readonly step: StreamPolisStep['name'];
      readonly isDecided: boolean;
      readonly error: DomainError;
    };
