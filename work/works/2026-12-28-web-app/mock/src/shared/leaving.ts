/**
 * Уход из учёбы и возврат. Правила школы: уходит и просится обратно только сам
 * студент, причину и слова у него не спрашивают; в идущий поток возвращает
 * ментор, в набор записываются снова. Пройденное остаётся у записи.
 */
import type {
  Day,
  Stream,
  StudentRecord,
  StudyPause,
  StudySession,
  Task,
} from '../../data/mock.types.ts';
import type { World } from './tasks.ts';
import { addDays, dayOf } from './time.ts';

/** Неделю после ухода ушедший и ментор могут написать отзывы друг о друге. */
export const REVIEW_DAYS = 7;

const find = (world: World, recordId: string): StudentRecord => {
  const record = world.records.find(({ id }) => id === recordId);
  if (!record) throw new Error(`Нет записи ${recordId}`);
  return record;
};

const isAbout = (recordId: string) => (task: Task) =>
  'recordId' in task && task.recordId === recordId;

const without = <T>(
  from: Readonly<Record<string, T>>,
  key: string,
): Readonly<Record<string, T>> =>
  Object.fromEntries(Object.entries(from).filter(([other]) => other !== key));

/** Учится или записан: есть откуда уходить. */
export const canLeave = ({ status }: StudentRecord): boolean =>
  status === 'active' || status === 'enrolled';

// --- Уйти ---

/** Открытое занятие закрывается, закрытое по таймеру вернуть уже нельзя. */
const sessionLeft = (session: StudySession, at: string): StudySession => {
  if (session.closed === null) return { ...session, closed: { by: 'self', at } };
  if (session.closed.by !== 'timer') return session;
  const { returnUntil } = session.closed;
  return Date.parse(returnUntil) > Date.parse(at)
    ? { ...session, closed: { ...session.closed, returnUntil: at } }
    : session;
};

const pauseLeft = (pause: StudyPause, at: string): StudyPause =>
  pause.ended ? pause : { ...pause, ended: { at, by: 'left' } };

export const leave = (world: World, recordId: string, now: number): World => {
  const record = find(world, recordId);
  if (!canLeave(record)) throw new Error(`Не учится: ${recordId}`);
  const at = new Date(now).toISOString();
  const left: StudentRecord = {
    ...record,
    status: 'abandoned',
    standing: null,
    idle: null,
    sessions: record.sessions.map((session) => sessionLeft(session, at)),
    pauses: record.pauses.map((pause) => pauseLeft(pause, at)),
    left: { at, cause: 'voluntary', reason: null },
  };
  return {
    ...world,
    records: world.records.map((other) => (other === record ? left : other)),
    tasks: world.tasks.filter((task) => !isAbout(recordId)(task)),
    reminders: without(world.reminders, recordId),
  };
};

// --- Вернуться ---

/** Что с возвратом: просьба, решение по ней или другой путь. */
export type Return =
  | { readonly kind: 'can-ask' }
  | { readonly kind: 'asked'; readonly at: number }
  | { readonly kind: 'refused'; readonly at: number; readonly reason: string }
  /** Поток ещё в наборе: записаться снова можно без ментора. */
  | { readonly kind: 'enroll-again' }
  /** Поток завершён: остаётся новый поток курса. */
  | { readonly kind: 'closed' };

export const returnOf = (
  world: World,
  record: StudentRecord,
  stream: Stream['status'],
): Return => {
  if (stream === 'enrolling') return { kind: 'enroll-again' };
  if (stream === 'finished') return { kind: 'closed' };
  const request = world.tasks.find(
    (task) => task.kind === 'return-request' && task.recordId === record.id,
  );
  if (request) return { kind: 'asked', at: Date.parse(request.openedAt) };
  const refusal = world.refusals[record.id];
  return refusal
    ? { kind: 'refused', at: Date.parse(refusal.at), reason: refusal.reason }
    : { kind: 'can-ask' };
};

/** Просьба без слов: у ментора появляется задача «Просится обратно». */
export const askBack = (
  world: World,
  recordId: string,
  mentorId: string,
  now: number,
): World => {
  const record = find(world, recordId);
  if (record.status !== 'abandoned') throw new Error(`Не уходил: ${recordId}`);
  if (world.tasks.some(isAbout(recordId))) throw new Error(`Уже просится: ${recordId}`);
  return {
    ...world,
    refusals: without(world.refusals, recordId),
    tasks: [
      ...world.tasks,
      {
        id: `task-return-${recordId}`,
        assigneeId: mentorId,
        openedAt: new Date(now).toISOString(),
        kind: 'return-request',
        recordId,
        message: null,
      },
    ],
  };
};

// --- Что ещё меняется ---

/** Последний день, когда ушедший и ментор пишут друг о друге; `null` — поздно. */
export const reviewsUntil = (
  { left }: StudentRecord,
  now: number,
  timeZone: string,
): Day | null => {
  if (!left) return null;
  const until = addDays(dayOf(Date.parse(left.at), timeZone), REVIEW_DAYS);
  return dayOf(now, timeZone) <= until ? until : null;
};

/** Есть ли основание быть в группе студентов школы: учится, закончил или ведёт. */
export const inStudentGroup = (
  personId: string,
  records: readonly StudentRecord[],
  streams: readonly Stream[],
): boolean =>
  records.some(
    (record) => record.personId === personId && (canLeave(record) || record.outcome !== null),
  ) || streams.some(({ mentorId }) => mentorId === personId);
