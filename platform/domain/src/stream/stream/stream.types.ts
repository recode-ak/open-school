import type { Timestamp } from 'dmg-core';
import type { MemberStatus, StudentStatus } from '../student/student.state';
import type { StudentEntry } from '../student/student.types';

/**
 * Факт о студенте потока для домена потока: чужой агрегат (студент)
 * отвечает за исход, поток спрашивает только итог. Строит UC
 * `complete-stream.uc.ts` прикладного слоя через `StreamMembersDqs`.
 */
export type StreamStudentFact = {
  readonly studentId: string;
  readonly userId: string;
  /** Сырой статус студента в потоке. */
  readonly status: StudentStatus;
  /** У студента есть итоговый исход — поток не ждёт его. */
  readonly settled: boolean;
  /** Студент учится или только зачислен. */
  readonly inProgress: boolean;
  /** Студент ещё не приступал к шагам. */
  readonly neverStarted: boolean;
};

/**
 * Кто мешает завершить идущий поток (SC-4): записи без итога — учатся,
 * зачислены или на паузе (`userId`, давние первыми) — и число ждущих заявок.
 * Пусто и ноль — завершать можно.
 */
export type CompletionBlockers = {
  readonly withoutOutcome: readonly string[];
  readonly requests: number;
};

/**
 * Ждущее решения ментора: заявка в поток или просьба ушедшего вернуться
 * (`isReturn`) и момент подачи (`StreamMembersDqs.requests`).
 */
export type PendingRequest<R> = {
  readonly student: R;
  readonly requestedAt: Timestamp;
  readonly isReturn: boolean;
};

/** Факт об участнике потока: запись без заявки и отклонённой заявки. */
export type StreamMemberFact = Omit<StreamStudentFact, 'status'> & {
  readonly status: MemberStatus;
};

/**
 * Место шага в снимке контента потока: куда идёт студент после шага и на
 * каком уровне заканчивается переход (урок, проект).
 */
export type StepPlace = {
  /** Следующий шаг по порядку обхода; нет — шаг последний в потоке. */
  readonly nextStepId?: string;
  readonly lessonId: string;
  readonly projectId: string;
  readonly lastInLesson: boolean;
  readonly lastLessonInProject: boolean;
};

/** Вход в поток для записи: вид входа открытого потока или `closed` — записаться нельзя. */
export type StreamEntry = StudentEntry | 'closed';

/**
 * Час «пора запустить» по UTC (09:00 школы в UTC+5; расписания — в UTC,
 * D-90): расписание задания дня старта и правило `StreamAr.isStartDue` —
 * одно знание. Момент «пора» — первый такой момент не раньше начала дня
 * старта по зоне школы: первый прогон задания в день старта.
 */
export const START_DUE_AT = { hour: 4, minute: 0 } as const;

/** «Пора запустить» в наборе: день старта сегодня или уже прошёл. */
export type StartDue = 'today' | 'past';
