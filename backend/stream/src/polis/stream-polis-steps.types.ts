import type { GetParticipantsUcDef } from '@o-scl/domain/polis/contract';
import type {
  STUDENT_POLIS_CALLS,
  STUDENT_POLIS_REFUSALS,
  StreamPolisStep,
  StudentErrors,
} from '@o-scl/domain/stream';
import type {
  Caller,
  CoreError,
  DomainError,
  ErrorOf,
  InputOf,
  OutputOf,
  Result,
} from 'dmg-core';

/** Операция polis, которой школа записывает действие студента или сверяет его. */
export type StudentPolisCall =
  | (typeof STUDENT_POLIS_CALLS)[number]
  | typeof GetParticipantsUcDef;

/** Вызов операции polis от имени операции школы; `caller` нет — от её вызвавшего. */
export type CallPolis = <D extends StudentPolisCall>(
  def: D,
  input: InputOf<D>,
  caller?: Caller,
) => Promise<Result<OutputOf<D>, DomainError>>;

/**
 * Чем кончились шаги: сделаны, polis отказал — или не ответил, и записано ли
 * действие, неизвестно.
 */
export type StepsOutcome =
  | { readonly kind: 'done' }
  | {
      readonly kind: 'refused' | 'silent';
      readonly step: StreamPolisStep['name'];
      readonly error: DomainError;
    };

/** Отказ действия студента, причину которого видит человек. */
export type StudentPolisError =
  | ErrorOf<(typeof STUDENT_POLIS_REFUSALS)[number]>
  | ErrorOf<typeof StudentErrors.POLIS_SILENT>
  | CoreError;
