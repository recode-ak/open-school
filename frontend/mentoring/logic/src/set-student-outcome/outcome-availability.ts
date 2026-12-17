import { StudentErrors } from '@o-scl/domain/stream/contract';
import { Visible } from '@o-scl/fe-app';
import { Availability } from 'dmg-ui';
import type { OutcomeAccess } from './student-outcome.types';

/**
 * Доступность итогов экрана «Итог» по правам и положению записи. Нет права
 * управлять потоком — итоги скрыты; ушедшему итог не нужен — скрыты. Итог
 * зачисленному, не начавшему, отключён с текстом ошибки домена, которую
 * вернула бы команда. Граница остаётся за Policy UC: скрытие её не заменяет.
 */
export class OutcomeAvailability {
  private constructor() {}

  static of({ canManage, state }: OutcomeAccess): Availability {
    if (!canManage || state === 'left') return Visible.when(false);
    return state === 'enrolled'
      ? Availability.disabled(StudentErrors.NOT_COMPLETABLE.label)
      : Availability.yes();
  }
}
