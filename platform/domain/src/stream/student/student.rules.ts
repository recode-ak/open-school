import type { ModulePrerequisite } from '@o-scl/domain/course/contract';
import {
  DomainRuleDef,
  ok,
  type ReadonlyAr,
  RulesDef,
  type Timestamp,
} from 'dmg-core';
import type { EnrollmentAttemptAr } from '../enrollment-attempt/enrollment-attempt.ar';
import type { StreamAr } from '../stream/stream.ar';
import type { StudentAr } from './student.ar';
import { StudentErrors } from './student.errors';

/**
 * Контекст правил зачисления: поток, субъект, запись попыток пары, момент
 * проверки, все записи пользователя и условие допуска к модулю от курсов.
 * Правило объявляет ту часть, которую читает (`Pick`), — так его проверяют по
 * одному, без сборки всего контекста.
 */
export type EnrollStudentCtx = {
  readonly stream: ReadonlyAr<StreamAr>;
  readonly userId: string;
  readonly attempt?: ReadonlyAr<EnrollmentAttemptAr>;
  readonly at: Timestamp;
  readonly userStudents: readonly ReadonlyAr<StudentAr>[];
  readonly prerequisite: ModulePrerequisite;
};

/** Записи, которые операция собирается менять. */
export type NoBegunCtx = {
  readonly touched: readonly ReadonlyAr<StudentAr>[];
};

/**
 * Прежнее действие с записью доведено: пока polis не подтвердил его, вторую
 * перемену поверх не начинают.
 */
const noBegun = DomainRuleDef.define({
  name: 'noBegun',
  label: 'Прежнее действие доведено',
  description:
    'Запись студента не меняют, пока прежнее действие с ней записывается в polis.',
  error: StudentErrors.POLIS_PENDING,
  check: ({ touched }: NoBegunCtx) =>
    touched.some((student) => student.begun() !== undefined)
      ? StudentErrors.POLIS_PENDING.err()
      : ok(),
});

/**
 * Поток открыт: в наборе (зачисление) или идёт (заявка); в завершённый и
 * архивный записаться нельзя.
 */
const streamOpen = DomainRuleDef.define({
  name: 'streamOpen',
  label: 'Поток открыт',
  description:
    'Записаться можно в поток в наборе или идущий: в наборе — зачисление, в идущем — заявка ментору.',
  error: StudentErrors.ENROLLMENT_CLOSED,
  check: ({ stream }: Pick<EnrollStudentCtx, 'stream'>) =>
    stream.entry() === 'closed' ? StudentErrors.ENROLLMENT_CLOSED.err() : ok(),
});

/**
 * Поток идёт — для возврата выбывшего: в наборе `active` ещё не бывает,
 * завершённый и архивный не принимают никого.
 */
const streamRunning = DomainRuleDef.define({
  name: 'streamRunning',
  label: 'Поток идёт',
  description:
    'Вернуть выбывшего студента можно только в идущий поток: не в наборе, не в завершённый и не в архивный.',
  error: StudentErrors.RETURN_CLOSED,
  check: ({ stream }: Pick<EnrollStudentCtx, 'stream'>) =>
    stream.isRunning() ? ok() : StudentErrors.RETURN_CLOSED.err(),
});

/**
 * Поток идёт — для просьбы ушедшего вернуться: то же условие, что у возврата
 * (`streamRunning`), но отказ — словами попросившегося.
 */
const streamRunningForReturn = DomainRuleDef.define({
  name: 'streamRunningForReturn',
  label: 'Поток идёт — для просьбы вернуться',
  description:
    'Попроситься обратно можно только в идущий поток: не в наборе, не в завершённый и не в архивный.',
  error: StudentErrors.RETURN_REQUEST_CLOSED,
  check: ({ stream }: Pick<EnrollStudentCtx, 'stream'>) =>
    stream.isRunning() ? ok() : StudentErrors.RETURN_REQUEST_CLOSED.err(),
});

/** Ментор потока не записывается в него студентом. */
const notStreamMentor = DomainRuleDef.define({
  name: 'notStreamMentor',
  label: 'Не ментор потока',
  description: 'Ментор потока не записывается в него студентом.',
  error: StudentErrors.MENTOR_CANNOT_ENROLL,
  check: ({ stream, userId }: Pick<EnrollStudentCtx, 'stream' | 'userId'>) =>
    stream.isMentoredBy(userId)
      ? StudentErrors.MENTOR_CANNOT_ENROLL.err()
      : ok(),
});

/**
 * Выбывший из идущего потока не записывается в него снова: просится
 * обратно, решает ментор. В наборе выбывший записывается снова сам — той же
 * записью (`StudentAr.reenroll`). Старые записи ухода без деталей тоже в
 * счёт.
 */
const notLeftThisStream = DomainRuleDef.define({
  name: 'notLeftThisStream',
  label: 'Не выбывал из идущего потока',
  description:
    'Записаться в идущий поток нельзя, если пользователь из него уже выбыл: вернуть может только ментор. В наборе выбывший записывается снова той же записью.',
  error: StudentErrors.LEFT_THIS_STREAM,
  check: ({
    stream,
    userStudents,
  }: Pick<EnrollStudentCtx, 'stream' | 'userStudents'>) =>
    stream.isRunning() &&
    userStudents.some(
      (student) =>
        student.belongsToStream(stream.uuid) &&
        student.outcomeCategory() === 'abandoned',
    )
      ? StudentErrors.LEFT_THIS_STREAM.err()
      : ok(),
});

/**
 * Выпускник этого потока (любой исход модуля) не записывается в него снова —
 * ни в наборе, ни в идущем: повтор модуля — в другом потоке.
 */
const notFinishedThisStream = DomainRuleDef.define({
  name: 'notFinishedThisStream',
  label: 'Не проходил этот поток',
  description:
    'Записаться в поток нельзя, если пользователь его уже прошёл (любой исход модуля).',
  error: StudentErrors.FINISHED_THIS_STREAM,
  check: ({
    stream,
    userStudents,
  }: Pick<EnrollStudentCtx, 'stream' | 'userStudents'>) =>
    userStudents.some(
      (student) =>
        student.belongsToStream(stream.uuid) &&
        student.outcomeCategory() === 'completed',
    )
      ? StudentErrors.FINISHED_THIS_STREAM.err()
      : ok(),
});

/**
 * В этот поток нет ждущей заявки пользователя. Отклонённая не мешает:
 * повторная заявка — новая запись.
 */
const noPendingRequest = DomainRuleDef.define({
  name: 'noPendingRequest',
  label: 'Нет ждущей заявки в поток',
  description:
    'Повторно подать заявку в поток нельзя, пока ментор не решил по прежней.',
  error: StudentErrors.REQUEST_PENDING,
  check: ({
    stream,
    userStudents,
  }: Pick<EnrollStudentCtx, 'stream' | 'userStudents'>) =>
    userStudents.some(
      (student) =>
        student.belongsToStream(stream.uuid) && student.isRequested(),
    )
      ? StudentErrors.REQUEST_PENDING.err()
      : ok(),
});

/**
 * Запись пары не в блокировке: блокировка идёт — отказ с её сроком. Счёт
 * серии — ответ агрегата попыток; правило только переводит его в отказ.
 */
const attemptsAvailable = DomainRuleDef.define({
  name: 'attemptsAvailable',
  label: 'Попытки не исчерпаны',
  description:
    'После трёх неверных слов подряд запись закрывается на время; смена кодового слова потока блокировку снимает.',
  error: StudentErrors.TOO_MANY_ATTEMPTS,
  check: ({
    stream,
    attempt,
    at,
  }: Pick<EnrollStudentCtx, 'stream' | 'attempt' | 'at'>) => {
    const lockedUntil = attempt?.lockedUntil(
      at,
      stream.enrollmentKeyChangedAt(),
    );
    return lockedUntil === undefined
      ? ok()
      : StudentErrors.TOO_MANY_ATTEMPTS.err({ lockedUntil });
  },
});

/**
 * В этом потоке у пользователя нет живой записи (зачислен или учится): вторую
 * запись в тот же поток не заводят. Записи других потоков правилу не важны.
 */
const notStudyingThisStream = DomainRuleDef.define({
  name: 'notStudyingThisStream',
  label: 'Не учится в этом потоке',
  description:
    'Записаться в поток нельзя, если в нём у пользователя уже есть живая запись — зачислен или учится.',
  error: StudentErrors.STUDYING_THIS_STREAM,
  check: ({
    stream,
    userStudents,
  }: Pick<EnrollStudentCtx, 'stream' | 'userStudents'>) =>
    userStudents.some(
      (student) =>
        student.belongsToStream(stream.uuid) && student.isInProgress(),
    )
      ? StudentErrors.STUDYING_THIS_STREAM.err()
      : ok(),
});

/**
 * Допуск к модулю по вердикту курса (D-65): правило ничего не сравнивает, а
 * переводит вердикт в отказ. Название предыдущего модуля — для текста отказа;
 * `closed` — предыдущий модуль определить нельзя.
 */
const prerequisitePassed = DomainRuleDef.define({
  name: 'prerequisitePassed',
  label: 'Предыдущий модуль пройден',
  description:
    'Зачислить на модуль можно, только если пройден предыдущий модуль курса (если он есть).',
  error: StudentErrors.PREREQUISITE_NOT_PASSED,
  check: ({ prerequisite }: Pick<EnrollStudentCtx, 'prerequisite'>) => {
    if (prerequisite.admitted) return ok();
    return StudentErrors.PREREQUISITE_NOT_PASSED.err({
      moduleTitle:
        prerequisite.reason === 'closed' ? 'предыдущий' : prerequisite.title,
    });
  },
});

/** В потоке есть хотя бы один шаг. */
const streamHasSteps = DomainRuleDef.define({
  name: 'streamHasSteps',
  label: 'В потоке есть шаги',
  description:
    'Зачислить можно только в поток, в снимке контента которого есть шаг.',
  error: StudentErrors.NO_STEPS,
  check: ({ stream }: Pick<EnrollStudentCtx, 'stream'>) =>
    stream.firstStepId() === undefined ? StudentErrors.NO_STEPS.err() : ok(),
});

/**
 * Правила зачисления и заявки: поток открыт → не ментор потока → не выбывал
 * из потока → не проходил поток → нет ждущей заявки → не учится в этом потоке
 * → попытки не исчерпаны → допуск → шаги. Окончательные факты о записях этого
 * потока идут раньше временной блокировки. Кодовое слово — не правило: оно
 * сверяется последним в `execute`, поэтому ни один отказ правила попытку не
 * тратит. Одобрение заявки берёт отсюда «поток открыт» и «шаги»; возврат
 * выбывшего — «поток идёт», просьба вернуться — «поток идёт» со своим отказом.
 */
export const StudentRules = RulesDef.define({
  name: 'student',
  label: 'Правила студентов',
  description:
    'Допустимость зачисления студента на поток, заявки в идущий поток, её одобрения, возврата выбывшего и его просьбы вернуться; любая перемена записи ждёт прежнюю.',
  rules: {
    noBegun,
    streamOpen,
    streamRunning,
    streamRunningForReturn,
    notStreamMentor,
    notLeftThisStream,
    notFinishedThisStream,
    noPendingRequest,
    notStudyingThisStream,
    attemptsAvailable,
    prerequisitePassed,
    streamHasSteps,
  },
});
