import { PolisErrors } from '@o-scl/domain/polis/contract';
import { CoreErrors, type DomainError } from 'dmg-core';

const NO_RIGHTS = 'Недостаточно прав для этого действия в потоке';

/** Отказы, чьи слова — о полисе: человек в школе знает только поток. */
const SCHOOL_WORDS: ReadonlyMap<string, string> = new Map([
  [CoreErrors.ACCESS_DENIED.code, NO_RIGHTS],
  [PolisErrors.CLOSED.code, 'Поток уже закрыт'],
  [
    PolisErrors.ALREADY_MEMBER.code,
    'Студентом не записать: этот человек ведёт поток',
  ],
]);

/** Поток ещё только создают: закрыт полис школы, а не его. */
const CREATE_WORDS: ReadonlyMap<string, string> = new Map([
  [
    PolisErrors.CLOSED.code,
    'Поток не создать: школа закрыта для новых потоков',
  ],
]);

/**
 * Отказ polis словами школы: код и поля прежние, меняется то, что прочтут
 * человек и агент. Настоящую причину пишет в журнал вызывающий.
 */
export class RefusalWords {
  private constructor() {}

  /** Своих слов у школы нет — тот же отказ. */
  static of(error: DomainError, action?: string): DomainError {
    const { code } = error;
    const label =
      (action === 'create' ? CREATE_WORDS.get(code) : undefined) ??
      SCHOOL_WORDS.get(code);
    if (label === undefined) return error;
    if (code !== CoreErrors.ACCESS_DENIED.code) return { ...error, label };
    // Экран показывает у отказа в праве `denyMessage`, а не название
    const denied = CoreErrors.ACCESS_DENIED.restore(error.payload);
    return {
      ...error,
      label,
      payload: { ...denied?.payload, denyMessage: label },
    };
  }
}
