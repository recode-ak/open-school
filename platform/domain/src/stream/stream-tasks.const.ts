import { F } from 'dmg-core';
import * as v from 'valibot';
import type { WaitWhat } from './student/student.types';

/**
 * Виды задач модуля потоков в «На мне» — `<модуль>.<имя>` (`kind`
 * дела приложения в polis). UI сверяет вид задачи с этим словарём.
 */
export const STREAM_TASK_KINDS = {
  /** Заявка в группу студентов ждёт решения организатора. */
  groupJoinRequest: 'stream.groupJoinRequest',
  /** Участник группы студентов без основания ждёт решения организатора. */
  groupOutsider: 'stream.groupOutsider',
  /** Заявка в идущий поток ждёт решения ментора потока. */
  enrollmentRequest: 'stream.enrollmentRequest',
  /** Ушедший просится обратно в идущий поток: решение ментора потока. */
  returnRequest: 'stream.returnRequest',
  /** Учёба студента стоит с 3-го дня или пауза кончилась, а он не вернулся: задача самому студенту. */
  studyStalled: 'stream.studyStalled',
  /** Студент не занимается с 7-го дня (после паузы — через 2 дня): задача ментору потока. */
  studentIdle: 'stream.studentIdle',
  /** Студент прошёл программу и ждёт итога: задача ментору потока. */
  outcomeDue: 'stream.outcomeDue',
  /** Наступил день старта, а поток ещё в наборе: задача ментору потока — запустить. */
  startDue: 'stream.startDue',
  /** Поток идёт, никто больше не учится и заявок без решения нет: задача ментору потока — завершить. */
  completable: 'stream.completable',
} as const;

/**
 * Начало видов модуля отзывов: их дела лежат в полисе потока и держат его
 * открытым. Словарь видов у него не взять — он сам зависит от потоков; что имя
 * то же, держит тест сборки `open-school-app.stream-polis.test.ts`.
 */
export const REVIEW_TASK_PREFIX = 'peer-review.';

/**
 * Задачи кругов отзывов: закрывает их только polis — вместе с кругом, поэтому
 * и с вышедшим сроком поток их ждёт. Что это те же виды, что у модуля отзывов,
 * держит тест сборки `open-school-app.rounds.test.ts`.
 */
export const REVIEW_ROUND_TASKS: readonly string[] = [
  `${REVIEW_TASK_PREFIX}ended`,
  `${REVIEW_TASK_PREFIX}left`,
];

/**
 * Виды задач потоков со своей цепочкой касаний: напоминают о себе сами
 * (предупреждения простоя студенту, повтор «не занимается» ментору) —
 * в утреннюю сводку модуля задач не входят.
 */
export const STREAM_SELF_TOUCHED_TASK_KINDS: readonly string[] = [
  STREAM_TASK_KINDS.studyStalled,
  STREAM_TASK_KINDS.studentIdle,
];

/**
 * Виды задач ментора, по напоминанию о которых ждущему уходит весть
 * (получатели — `listCaseWaiters`): вид задачи → чего ждёт запись. Ключ и `refs`
 * всех трёх — запись студента.
 */
export const STREAM_WAIT_TASK_KINDS: Readonly<Record<string, WaitWhat>> = {
  [STREAM_TASK_KINDS.enrollmentRequest]: 'enrollment',
  [STREAM_TASK_KINDS.returnRequest]: 'return',
  [STREAM_TASK_KINDS.outcomeDue]: 'outcome',
};

/**
 * Форма `refs` задачи по виду: какие идентификаторы потоки кладут в задачу.
 * UI разбирает ими `refs` прежде, чем дочитать карточку у потоков.
 */
export const StreamTaskRefs = {
  groupJoinRequest: v.object({
    participantId: F.uuid('участника группы'),
    userId: F.uuid('подавшего заявку'),
  }),
  groupOutsider: v.object({
    participantId: F.uuid('участника группы'),
    userId: F.uuid('участника без основания'),
  }),
  enrollmentRequest: v.object({
    studentId: F.uuid('записи-заявки'),
    userId: F.uuid('подавшего заявку'),
    streamId: F.uuid('потока'),
  }),
  returnRequest: v.object({
    studentId: F.uuid('записи ушедшего'),
    userId: F.uuid('попросившегося'),
    streamId: F.uuid('потока'),
  }),
  studyStalled: v.object({
    studentId: F.uuid('записи студента'),
    userId: F.uuid('студента'),
    streamId: F.uuid('потока'),
  }),
  studentIdle: v.object({
    studentId: F.uuid('записи студента'),
    userId: F.uuid('студента'),
    streamId: F.uuid('потока'),
  }),
  outcomeDue: v.object({
    studentId: F.uuid('записи студента'),
    userId: F.uuid('студента'),
    streamId: F.uuid('потока'),
  }),
  startDue: v.object({
    streamId: F.uuid('потока'),
  }),
  completable: v.object({
    streamId: F.uuid('потока'),
  }),
} as const;
