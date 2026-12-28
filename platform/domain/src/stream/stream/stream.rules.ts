import {
  DomainRuleDef,
  err,
  ok,
  type ReadonlyAr,
  RulesDef,
  type Timestamp,
} from 'dmg-core';
import type { StudentMark } from '../student/student-record.types';
import type { StreamAr } from './stream.ar';
import { StreamErrors } from './stream.errors';
import type { StreamStudentFact } from './stream.types';
import type { StreamMark } from './stream-record.types';
import { StreamTitle } from './stream-title';

/** Контекст правила завершения: студенты потока. */
export type StudentsSettledCtx = {
  readonly students: readonly StreamStudentFact[];
};

/**
 * Поток завершается, только когда у каждого студента есть исход и нет
 * ждущих заявок — допуск без субъекта (D-40). «Ждёт ли поток запись»
 * отвечает студент (`settled` в факте); отказ перечисляет тех, кто ещё не
 * определился. Отклонённая заявка не мешает.
 */
const studentsSettled = DomainRuleDef.define({
  name: 'studentsSettled',
  label: 'У всех студентов есть исход',
  description:
    'Поток завершается, только если ни один студент не учится и не ждёт старта, а заявок без решения нет: ментор указал исход каждому и решил по заявкам.',
  error: StreamErrors.STUDENTS_IN_PROGRESS,
  check: ({ students }: StudentsSettledCtx) => {
    const pending = students
      .filter((student) => !student.settled)
      .map(({ userId, status }) => ({ userId, status }));
    return pending.length === 0
      ? ok()
      : err(StreamErrors.STUDENTS_IN_PROGRESS.make({ pending }));
  },
});

/** Контекст правила: поток, который меняют. */
export type NoBegunStreamCtx = { readonly stream: ReadonlyAr<StreamAr> };

/**
 * Прежнее действие с потоком доведено: пока polis не подтвердил его, вторую
 * перемену поверх не начинают.
 */
const noBegunStream = DomainRuleDef.define({
  name: 'noBegunStream',
  label: 'Поток сохранён',
  description:
    'Поток не меняют, пока прежнее действие с ним записывается в polis.',
  error: StreamErrors.POLIS_PENDING,
  check: ({ stream }: NoBegunStreamCtx) =>
    stream.begun() === undefined ? ok() : StreamErrors.POLIS_PENDING.err(),
});

/** Контекст правила: записи потока, чьё действие ещё у polis. */
export type NoBegunStudentsCtx = {
  readonly begun: readonly StudentMark[];
};

/**
 * Записи потока доведены: начатая ещё видна прежней, и поток посчитал бы её
 * не так, как она запишется.
 */
const noBegunStudents = DomainRuleDef.define({
  name: 'noBegunStudents',
  label: 'Записи студентов сохранены',
  description:
    'Поток не запускают, не завершают и не обновляют его контент, пока хоть одна запись его студента ждёт polis.',
  error: StreamErrors.STUDENTS_BEGUN,
  check: ({ begun }: NoBegunStudentsCtx) =>
    begun.length === 0 ? ok() : StreamErrors.STUDENTS_BEGUN.err(),
});

/** Контекст правила старта: изменённый момент старта и «сейчас». */
export type StartNotInPastCtx = {
  readonly startDate?: Timestamp;
  readonly now: Timestamp;
};

/**
 * Старт не в прошлом: сравнение моментов — старт вводится датой и временем
 * по зоне школы и приходит моментом UTC. `startDate` нет — старт не менялся:
 * правка названия потока со старым стартом не должна отказывать.
 */
const startNotInPast = DomainRuleDef.define({
  name: 'startNotInPast',
  label: 'Старт не в прошлом',
  description:
    'Момент старта не раньше текущего; проверяется только изменённый старт.',
  error: StreamErrors.START_IN_PAST,
  check: ({ startDate, now }: StartNotInPastCtx) =>
    startDate === undefined || startDate >= now
      ? ok()
      : StreamErrors.START_IN_PAST.err(),
});

/** Контекст правила названия: новое название и другие потоки школы. */
export type TitleFreeCtx = {
  /** Нет — название не меняют. */
  readonly title?: string;
  readonly others: readonly StreamMark[];
};

/** Повторов не допускает школа: одноимённые потоки не различить в списках. */
const titleFree = DomainRuleDef.define({
  name: 'titleFree',
  label: 'Название свободно',
  description:
    'Такого названия нет у другого потока школы, в том числе завершённого, архивного и ещё сохраняемого; регистр и лишние пробелы не в счёт. Проверяется только новое название.',
  error: StreamErrors.TITLE_TAKEN,
  check: ({ title, others }: TitleFreeCtx) =>
    title !== undefined &&
    others.some((other) => new StreamTitle(other.title).isSame(title))
      ? StreamErrors.TITLE_TAKEN.err()
      : ok(),
});

export const StreamRules = RulesDef.define({
  name: 'stream',
  label: 'Правила потоков',
  description:
    'Допустимость действий с потоком: состояние студентов, момент старта и название.',
  rules: {
    noBegunStream,
    noBegunStudents,
    studentsSettled,
    startNotInPast,
    titleFree,
  },
});
