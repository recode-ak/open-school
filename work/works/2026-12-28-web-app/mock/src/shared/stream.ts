/** Поток глазами ментора: кто ждёт, кто молчит, кто на паузе, кто занимается. */
import type {
  EnrollmentRequest,
  LeftDetails,
  ModuleOutcome,
  StudentRecord,
  Task,
} from '../../data/mock.types.ts';
import { lastSession } from './facts.ts';
import { pauseNow } from './pause.ts';
import { dayOf, dayTitle, dayWords } from './time.ts';
import { days } from './words.ts';

/** С четвёртого дня без занятий человек молчит, раньше — просто темп ниже. */
export const SILENT_FROM = 4;

// --- Что с человеком ---

export type Sign =
  | { readonly kind: 'studying' }
  | { readonly kind: 'awaiting-outcome' }
  | { readonly kind: 'paused'; readonly lastDay: string }
  | { readonly kind: 'silent'; readonly days: number }
  | { readonly kind: 'slow' }
  | { readonly kind: 'studied'; readonly at: number }
  | { readonly kind: 'not-started' }
  | { readonly kind: 'left'; readonly at: number; readonly cause: LeftDetails['cause'] }
  | { readonly kind: 'outcome'; readonly outcome: ModuleOutcome };

export const outcomeTitles: Readonly<Record<ModuleOutcome, string>> = {
  advanced: 'Пройден',
  not_advanced: 'Пройден, но не освоен',
  unfinished: 'Не пройден',
};

export const signOf = (record: StudentRecord): Sign => {
  if (record.left)
    return { kind: 'left', at: Date.parse(record.left.at), cause: record.left.cause };
  if (
    record.status === 'advanced' ||
    record.status === 'not_advanced' ||
    record.status === 'unfinished'
  )
    return { kind: 'outcome', outcome: record.status };
  if (lastSession(record)?.closed === null) return { kind: 'studying' };
  if (record.currentStepId === null) return { kind: 'awaiting-outcome' };
  const pause = pauseNow(record);
  if (pause) return { kind: 'paused', lastDay: pause.lastDay };
  if (record.idle && record.idle.days >= SILENT_FROM)
    return { kind: 'silent', days: record.idle.days };
  if (record.standing === 'lagging') return { kind: 'slow' };
  return record.lastStudiedAt === null
    ? { kind: 'not-started' }
    : { kind: 'studied', at: Date.parse(record.lastStudiedAt) };
};

/**
 * То же для всех, кроме ментора: без сравнения с группой и без счёта
 * пропущенных дней — только когда было занятие.
 */
export const openSignOf = (record: StudentRecord): Sign => {
  const sign = signOf(record);
  if (sign.kind !== 'silent' && sign.kind !== 'slow') return sign;
  return record.lastStudiedAt === null
    ? { kind: 'not-started' }
    : { kind: 'studied', at: Date.parse(record.lastStudiedAt) };
};

/** Словами школы и без рода: пола человека школа не знает. */
export const signText = (sign: Sign, now: number, timeZone: string): string => {
  switch (sign.kind) {
    case 'studying':
      return 'Занимается сейчас';
    case 'awaiting-outcome':
      return 'Программа пройдена, ждёт итога';
    case 'paused':
      return `Пауза по ${dayTitle(sign.lastDay)}`;
    case 'silent':
      return `Без занятий: ${days(sign.days)}`;
    case 'slow':
      return 'Темп ниже, чем у группы';
    case 'studied':
      return `Занятие ${dayWords(sign.at, now, timeZone)}`;
    case 'not-started':
      return 'Занятий ещё не было';
    case 'left': {
      const day = dayTitle(dayOf(sign.at, timeZone));
      return sign.cause === 'inactivity'
        ? `Без занятий, запись закрыта ${day}`
        : sign.cause === 'voluntary'
          ? `Уход по своему решению ${day}`
          : `Запись закрыта ментором ${day}`;
    }
    case 'outcome':
      return `Модуль ${outcomeTitles[sign.outcome].toLowerCase()}`;
  }
};

// --- Группы ---

export type StreamRow = {
  readonly personId: string;
  /** `null` — заявка: записи ещё нет. */
  readonly record: StudentRecord | null;
  readonly request: EnrollmentRequest | null;
  /** Задача ментора об этом человеке. */
  readonly task: Task | null;
};

export type StreamGroups = Readonly<
  Record<
    'waiting' | 'silent' | 'paused' | 'studying' | 'finished' | 'left',
    readonly StreamRow[]
  >
>;

type StreamData = {
  readonly records: readonly StudentRecord[];
  readonly requests: readonly EnrollmentRequest[];
  readonly tasks: readonly Task[];
};

const openedAt = (row: StreamRow) => Date.parse(row.task?.openedAt ?? '');
const studiedAt = (row: StreamRow) => Date.parse(row.record?.lastStudiedAt ?? '') || 0;

export const streamGroups = (streamId: string, data: StreamData): StreamGroups => {
  // Своя задача студента («Учёба стоит») в поток ментора не идёт.
  const mentorTasks = data.tasks.filter(({ kind }) => kind !== 'study-stalled');
  const rows: StreamRow[] = [
    ...data.records
      .filter((record) => record.streamId === streamId)
      .map((record) => ({
        personId: record.personId,
        record,
        request: null,
        task:
          mentorTasks.find((task) => 'recordId' in task && task.recordId === record.id) ??
          null,
      })),
    ...data.requests
      .filter(
        (request) => request.streamId === streamId && request.state.status === 'requested',
      )
      .map((request) => ({
        personId: request.personId,
        record: null,
        request,
        task:
          mentorTasks.find((task) => 'requestId' in task && task.requestId === request.id) ??
          null,
      })),
  ];

  const groupOf = (row: StreamRow): keyof StreamGroups => {
    if (row.task && row.task.kind !== 'student-idle') return 'waiting';
    if (!row.record) return 'waiting';
    const { kind } = signOf(row.record);
    if (kind === 'left') return 'left';
    if (kind === 'outcome') return 'finished';
    if (kind === 'silent' || kind === 'paused') return kind;
    return 'studying';
  };
  const grouped = Map.groupBy(rows, groupOf);
  const isSlow = (row: StreamRow) =>
    row.record !== null && signOf(row.record).kind === 'slow' ? 0 : 1;

  return {
    waiting: (grouped.get('waiting') ?? []).toSorted((a, b) => openedAt(a) - openedAt(b)),
    silent: (grouped.get('silent') ?? []).toSorted((a, b) => studiedAt(a) - studiedAt(b)),
    paused: grouped.get('paused') ?? [],
    studying: (grouped.get('studying') ?? []).toSorted(
      (a, b) => isSlow(a) - isSlow(b) || studiedAt(b) - studiedAt(a),
    ),
    finished: grouped.get('finished') ?? [],
    left: grouped.get('left') ?? [],
  };
};

// --- Одной строкой ---

const people = ['', 'один', 'двое', 'трое', 'четверо', 'пятеро', 'шестеро', 'семеро'];

/** «Трое ждут тебя, один молчит» — ответ на «кто пропал» до списка. */
export const headline = (waiting: number, silent: number): string => {
  const who = (n: number) => people[n] ?? String(n);
  const parts = [
    waiting > 0 ? `${who(waiting)} ${waiting === 1 ? 'ждёт' : 'ждут'} тебя` : null,
    silent > 0 ? `${who(silent)} ${silent === 1 ? 'молчит' : 'молчат'}` : null,
  ].filter((part) => part !== null);
  const line = parts.join(', ') || 'никто не пропал';
  return line.charAt(0).toUpperCase() + line.slice(1);
};
