import { describe, expect, test } from 'bun:test';
import type { StudentView } from '@o-scl/domain/stream/contract';
import { StudentOutcomeStanding } from './student-outcome-standing';

// Положение записи для экрана «Итог» — по ответам агрегата (категория исхода,
// признаки, «зачислен»), без разбора статуса. Ушедший — как ушёл: покинул
// учёбу сам (`left_voluntarily`) или перестал учиться (`stopped_studying`:
// запись платформы и прежние записи ментора); без признака — без уточнения.
// Остальные ветки (итоги, «зачислен», «учится») держит матрица кода экрана
// (`student-outcome.scode.test.ts`).

type Outcome = StudentView['outcome'];

const viewOf = (
  outcome: Outcome,
  enrolled = false,
): Pick<StudentView, 'outcome' | 'enrolled'> => ({ outcome, enrolled });

describe('положение записи — ушедший', () => {
  test.each<{ signs: Outcome['signs']; left?: 'self' | 'stopped' }>([
    { signs: ['left_voluntarily'], left: 'self' },
    { signs: ['stopped_studying'], left: 'stopped' },
    { signs: ['never_started', 'stopped_studying'], left: 'stopped' },
    { signs: [] },
  ])('И-2. признаки $signs — left: $left', ({ signs, left }) => {
    expect(
      StudentOutcomeStanding.of(viewOf({ category: 'abandoned', signs })),
    ).toEqual(left === undefined ? { state: 'left' } : { state: 'left', left });
  });
});

describe('положение записи — заявка (T-DEBT-27)', () => {
  // Экран для заявки недостижим: в составе и прогрессе заявок нет, итог
  // режет UC (`NOT_COMPLETABLE`). Характеризация нынешнего ответа: заявка и
  // отклонённая заявка не зачислены — «учится».
  test.each(['requested', 'declined'] as const)(
    'И-4. категория %s — studying',
    (category) => {
      expect(
        StudentOutcomeStanding.of(viewOf({ category, signs: [] })),
      ).toEqual({ state: 'studying' });
    },
  );
});
