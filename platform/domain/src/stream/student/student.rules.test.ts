import { describe, expect, it } from 'bun:test';
import type { ModulePrerequisite } from '@o-scl/domain/course/contract';
import { expectErr, expectOk } from 'dmg-core/testing';
import { EnrollmentAttemptAr } from '../enrollment-attempt/enrollment-attempt.ar';
import {
  stored as attemptStored,
  MINUTE,
  WINDOW,
} from '../enrollment-attempt/enrollment-attempt.fixture';
import { StreamAr } from '../stream/stream.ar';
import { stored as streamStored } from '../stream/stream.fixture';
import { StudentAr } from './student.ar';
import { MENTOR, stored, T0, USER } from './student.fixture';
import { StudentRules } from './student.rules';

// Перенос `LegacyStreamAr.enroll` (a-root.test.ts, ветки отказов) и
// `canEnrollNextModule` (policy.test.ts) на правила зачисления (D-40).
// Порядок: поток открыт (набор или идёт) → не ментор потока → не выбывал из
// этого потока → не прошёл этот поток → нет ждущей заявки → не учится в этом
// потоке → попытки не исчерпаны → допуск → есть шаги; кодовое слово — не правило: сверяется в `execute`
// (`StreamAr.acceptsEnrollmentKey`), неверное слово — исход `ok` с записью
// попытки, а блокировка — отказ `attemptsAvailable`. Набор в legacy не
// проверялся (P3-63). «Ментор потока не записывается в него студентом» — правило `notStreamMentor`.
// Допуск к модулю — вердикт курса (D-65): правило ничего не сравнивает, а
// переводит вердикт в отказ; «пройден» собирает `PassedModulesDqs` (TST-08).

const stream = (extra = {}) =>
  StreamAr.restore(streamStored('enrollment', extra));
const student = (status: Parameters<typeof stored>[0], extra = {}) =>
  StudentAr.restore(stored(status, extra));

const baseCtx = {
  stream: stream(),
  attempt: undefined as EnrollmentAttemptAr | undefined,
  at: T0,
  userStudents: [] as StudentAr[],
  prerequisite: { admitted: true } as ModulePrerequisite,
};

const {
  streamOpen,
  streamRunning,
  streamRunningForReturn,
  notStreamMentor,
  notLeftThisStream,
  notFinishedThisStream,
  noPendingRequest,
  attemptsAvailable,
  notStudyingThisStream,
  prerequisitePassed,
  streamHasSteps,
} = StudentRules.rules;

// Прежний блок `streamEnrolling` удалён (TST-08): «active → ENROLLMENT_CLOSED»
// отменено входом в идущий поток; граница «открыт» — здесь.
// Статусы потока правила не перечисляют — решают `isInProgress()`/`isRunning()`
// (переходы Def потока, снимок `docs/state`): по строке на исход.
describe('streamOpen', () => {
  it('поток в статусе enrollment (набор) — ok', () => {
    expectOk(
      streamOpen.check({
        ...baseCtx,
        stream: StreamAr.restore(streamStored('enrollment')),
      }),
    );
  });

  it('поток идёт (active) — ok', () => {
    expectOk(
      streamOpen.check({
        ...baseCtx,
        stream: StreamAr.restore(streamStored('active')),
      }),
    );
  });

  it('поток в статусе completed — STUDENT_ENROLLMENT_CLOSED', () => {
    expectErr(
      streamOpen.check({
        ...baseCtx,
        stream: StreamAr.restore(streamStored('completed')),
      }),
      'STUDENT_ENROLLMENT_CLOSED',
    );
  });
});

describe('streamRunning (возврат выбывшего: поток идёт, набор не считается)', () => {
  const ctxOf = (status: Parameters<typeof streamStored>[0]) => ({
    stream: StreamAr.restore(streamStored(status)),
  });

  it('поток идёт (active) — ok', () => {
    expectOk(streamRunning.check(ctxOf('active')));
  });

  it('поток в наборе (enrollment) — STUDENT_RETURN_CLOSED', () => {
    expectErr(
      streamRunning.check(ctxOf('enrollment')),
      'STUDENT_RETURN_CLOSED',
    );
  });

  it('поток завершён (completed) — STUDENT_RETURN_CLOSED', () => {
    expectErr(streamRunning.check(ctxOf('completed')), 'STUDENT_RETURN_CLOSED');
  });
});

describe('streamRunningForReturn (просьба вернуться: поток идёт)', () => {
  const ctxOf = (status: Parameters<typeof streamStored>[0]) => ({
    stream: StreamAr.restore(streamStored(status)),
  });

  it('поток идёт (active) — ok', () => {
    expectOk(streamRunningForReturn.check(ctxOf('active')));
  });

  it.each(['enrollment', 'completed', 'archived'] as const)(
    'поток %s — STUDENT_RETURN_REQUEST_CLOSED',
    (status) => {
      expectErr(
        streamRunningForReturn.check(ctxOf(status)),
        'STUDENT_RETURN_REQUEST_CLOSED',
      );
    },
  );
});

describe('notStreamMentor', () => {
  it('записывается не ментор потока — ok', () => {
    expectOk(notStreamMentor.check({ ...baseCtx, userId: USER }));
  });

  it('записывается ментор этого потока — STUDENT_MENTOR_CANNOT_ENROLL', () => {
    expectErr(
      notStreamMentor.check({ ...baseCtx, userId: MENTOR }),
      'STUDENT_MENTOR_CANNOT_ENROLL',
    );
  });
});

const OTHER_STREAM = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

// Какие статусы — «выбыл», «прошёл», «ждёт» — решают `outcomeCategory()` и
// `isRequested()`/`isInProgress()` (`student.ar.test.ts`, «вопросы»): здесь по
// строке на исход; запись другого потока — отдельная ветка `belongsToStream`.
describe('notLeftThisStream', () => {
  it('записей пользователя нет — ok', () => {
    expectOk(notLeftThisStream.check({ ...baseCtx, userStudents: [] }));
  });

  it('выбывший из этого потока, поток идёт (в том числе старая запись без abandonDetails) — STUDENT_LEFT_THIS_STREAM', () => {
    expectErr(
      notLeftThisStream.check({
        ...baseCtx,
        stream: StreamAr.restore(streamStored('active')),
        userStudents: [student('abandoned')],
      }),
      'STUDENT_LEFT_THIS_STREAM',
    );
  });

  it('выбывший из этого потока, поток в наборе — ok: записывается снова той же записью', () => {
    expectOk(
      notLeftThisStream.check({
        ...baseCtx,
        userStudents: [student('abandoned')],
      }),
    );
  });

  it('выбыл из другого потока, этот идёт — ok', () => {
    expectOk(
      notLeftThisStream.check({
        ...baseCtx,
        stream: StreamAr.restore(streamStored('active')),
        userStudents: [student('abandoned', { streamId: OTHER_STREAM })],
      }),
    );
  });

  it('запись advanced в идущем потоке — ok (блокирует только abandoned)', () => {
    expectOk(
      notLeftThisStream.check({
        ...baseCtx,
        stream: StreamAr.restore(streamStored('active')),
        userStudents: [student('advanced')],
      }),
    );
  });
});

describe('notFinishedThisStream (security major 2)', () => {
  it('записей пользователя нет — ok', () => {
    expectOk(notFinishedThisStream.check({ ...baseCtx, userStudents: [] }));
  });

  it('запись с исходом модуля в этом потоке — STUDENT_FINISHED_THIS_STREAM', () => {
    expectErr(
      notFinishedThisStream.check({
        ...baseCtx,
        userStudents: [student('unfinished')],
      }),
      'STUDENT_FINISHED_THIS_STREAM',
    );
  });

  it('запись abandoned в этом потоке — ok (блокирует только исход)', () => {
    expectOk(
      notFinishedThisStream.check({
        ...baseCtx,
        userStudents: [student('abandoned')],
      }),
    );
  });

  it('исход в другом потоке — ok', () => {
    expectOk(
      notFinishedThisStream.check({
        ...baseCtx,
        userStudents: [student('advanced', { streamId: OTHER_STREAM })],
      }),
    );
  });
});

describe('noPendingRequest', () => {
  it('записей пользователя нет — ok', () => {
    expectOk(noPendingRequest.check({ ...baseCtx, userStudents: [] }));
  });

  it('ждущая заявка в этом потоке — STUDENT_REQUEST_PENDING', () => {
    expectErr(
      noPendingRequest.check({
        ...baseCtx,
        userStudents: [student('requested')],
      }),
      'STUDENT_REQUEST_PENDING',
    );
  });

  it('заявка в другом потоке — ok', () => {
    expectOk(
      noPendingRequest.check({
        ...baseCtx,
        userStudents: [student('requested', { streamId: OTHER_STREAM })],
      }),
    );
  });

  it('отклонённая заявка в этом потоке — ok: повторная заявка новой записью', () => {
    expectOk(
      noPendingRequest.check({
        ...baseCtx,
        userStudents: [student('declined')],
      }),
    );
  });
});

// Лимит попыток: контекст — запись попыток пары (записи может не быть),
// момент `at` и поток (момент смены слова — граница счёта). Вопрос «сколько
// попыток и до какого времени» решает агрегат (`enrollment-attempt.ar.test.ts`);
// правило переводит его ответ в отказ. Прежний блок `enrollmentKeyAccepted`
// удалён (TST-08): ветки слова — `StreamAr.acceptsEnrollmentKey`, исход неверного
// слова — `enroll-student.uc.test.ts`.
describe('attemptsAvailable', () => {
  const attempt = (extra = {}) =>
    EnrollmentAttemptAr.restore(attemptStored(extra));
  const blocked = (lastFailureAt = T0) =>
    attempt({
      failures: 3,
      lastFailureAt,
      lockedUntil: lastFailureAt + WINDOW,
    });

  it('записи попыток нет — ok', () => {
    expectOk(attemptsAvailable.check(baseCtx));
  });

  it('блокировка идёт — STUDENT_TOO_MANY_ATTEMPTS с lockedUntil в payload', () => {
    const error = expectErr(
      attemptsAvailable.check({
        ...baseCtx,
        attempt: blocked(),
        at: T0 + WINDOW - 1,
      }),
      'STUDENT_TOO_MANY_ATTEMPTS',
    );

    expect(error.payload).toEqual({ lockedUntil: T0 + WINDOW });
  });

  it('время смены слова берётся из потока — блокировка прежнего слова снята, хотя срок не вышел', () => {
    expectOk(
      attemptsAvailable.check({
        ...baseCtx,
        stream: stream({
          enrollmentKey: 'новое',
          enrollmentKeyChangedAt: T0 + MINUTE,
        }),
        attempt: blocked(),
        at: T0 + 5 * MINUTE,
      }),
    );
  });
});

describe('notStudyingThisStream', () => {
  it('живая запись в другом потоке — ok (модуль потока правилу не важен)', () => {
    expectOk(
      notStudyingThisStream.check({
        ...baseCtx,
        userStudents: [student('active', { streamId: OTHER_STREAM })],
      }),
    );
  });

  it('живая запись в этом потоке — STUDENT_STUDYING_THIS_STREAM', () => {
    expectErr(
      notStudyingThisStream.check({
        ...baseCtx,
        userStudents: [
          student('abandoned', { streamId: OTHER_STREAM }),
          student('active', { streamId: baseCtx.stream.uuid }),
        ],
      }),
      'STUDENT_STUDYING_THIS_STREAM',
    );
  });

  it('запись abandoned в этом потоке — ok (её отсекают свои правила)', () => {
    expectOk(
      notStudyingThisStream.check({
        ...baseCtx,
        userStudents: [student('abandoned', { streamId: baseCtx.stream.uuid })],
      }),
    );
  });
});

describe('prerequisitePassed', () => {
  it('вердикт admitted (курса нет, модуль входной или предыдущий пройден) — ok', () => {
    expectOk(prerequisitePassed.check(baseCtx));
  });

  it('closed — отказ с «предыдущий»', () => {
    const error = expectErr(
      prerequisitePassed.check({
        ...baseCtx,
        prerequisite: { admitted: false, reason: 'closed' },
      }),
      'STUDENT_PREREQUISITE_NOT_PASSED',
    );
    expect(error.payload).toEqual({ moduleTitle: 'предыдущий' });
  });

  it('previous-not-passed — отказ с названием модуля из вердикта', () => {
    const error = expectErr(
      prerequisitePassed.check({
        ...baseCtx,
        prerequisite: {
          admitted: false,
          reason: 'previous-not-passed',
          title: 'Основы',
        },
      }),
      'STUDENT_PREREQUISITE_NOT_PASSED',
    );
    expect(error.payload).toEqual({ moduleTitle: 'Основы' });
  });
});

describe('streamHasSteps', () => {
  it('в снимке есть шаг — ok', () => {
    expectOk(streamHasSteps.check(baseCtx));
  });

  it('в снимке нет шагов — STUDENT_NO_STEPS', () => {
    expectErr(
      streamHasSteps.check({
        ...baseCtx,
        stream: stream({ contentSnapshot: [] }),
      }),
      'STUDENT_NO_STEPS',
    );
  });
});
