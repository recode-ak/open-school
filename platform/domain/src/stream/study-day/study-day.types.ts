import { F, type Timestamp } from 'dmg-core';
import * as v from 'valibot';
import { StudentPlaceVo } from '../student-place.types';
import type { DAY_REPORT_STATUSES, DayReportVo } from './study-day.state';

/**
 * Отрезок дня `[from, to)`: конец в отрезок не входит — шаг, сделанный ровно
 * в 22:00, относится уже к следующему отрезку, а не к обоим.
 */
export type DaySpan = {
  readonly from: Timestamp;
  readonly to: Timestamp;
};

/** День или неделя записи в polis: ключ — последний день — и отрезок. */
export type ReportSpan = { readonly day: string; readonly span: DaySpan };

/** Дни или недели записей о студентах на момент прогона. */
export type ReportSpans = {
  /** О чём пора писать; не о чем — `undefined`. */
  readonly last: ReportSpan | undefined;
  /** Отрезок записи по её дню; не день — `undefined`. */
  spanOf(day: string): DaySpan | undefined;
  /** Начатую запись этого дня повторять уже поздно. */
  isExpired(day: string): boolean;
  /** Успеет ли записать о студенте и следующий прогон. */
  canHoldStudent(span: DaySpan): boolean;
};

/** Урок или проект программы: название и его шаги. */
export type ProgramUnit = {
  readonly title: string;
  readonly stepIds: readonly string[];
};

/**
 * Уроки или проекты со своими шагами отрезка: закончены на нём, начаты на нём
 * и не закончены, начаты раньше и ещё идут. Порядок — программы.
 */
export type TouchedUnits = Readonly<
  Record<'finished' | 'started' | 'going', readonly ProgramUnit[]>
>;

/** Уроки или проекты отрезка — названиями из снимка потока, в порядке программы. */
const TitlesVo = (what: string) =>
  v.pipe(
    v.object({
      finished: v.pipe(
        v.array(v.string()),
        v.description(`${what}: закончены за отрезок`),
      ),
      started: v.pipe(
        v.array(v.string()),
        v.description(`${what}: сделан первый шаг, но не закончены`),
      ),
    }),
    v.description(`${what} отрезка: закончены и начаты`),
  );

/** Что студент сделал за отрезок. */
export const StudyWorkVo = v.pipe(
  v.object({
    steps: F.int('Своих шагов; зачтённые обновлением программы не в счёте'),
    minutes: F.int('Полных минут в занятиях'),
    lessons: TitlesVo('Уроки'),
    projects: TitlesVo('Учебные проекты'),
    lesson: v.optional(
      F.string(
        'Урок, на котором студент остановился: последнего шага, без шагов — открытого',
      ),
    ),
  }),
  v.description('Что студент сделал за отрезок дня'),
);
export type StudyWork = v.InferOutput<typeof StudyWorkVo>;

/** О ком строка сводки. */
export const DayPersonVo = v.object({
  studentId: F.uuid('записи студента'),
  userId: F.uuid('студента'),
});

/** Сводка студенту: что он сделал сегодня, сколько вчера и сколько обычно. */
export const StudentDaySummaryVo = v.object({
  ...DayPersonVo.entries,
  work: StudyWorkVo,
  yesterday: v.optional(F.int('Своих шагов за весь вчерашний день')),
  average: v.optional(
    F.int('Своих шагов в среднем за учебный день последних 4 недель'),
  ),
});
export type StudentDaySummary = v.InferOutput<typeof StudentDaySummaryVo>;

/** Строка ментору о занимавшемся: сделанное и место, без оценок. */
export const StudiedRowVo = v.object({
  ...DayPersonVo.entries,
  steps: F.int('Своих шагов за день'),
  minutes: F.int('Полных минут в занятиях'),
  finishedLessons: F.int('Уроков закончено за день'),
  finishedProjects: v.pipe(
    v.array(v.number()),
    v.description('Номера проектов программы, законченных за день'),
  ),
  place: v.optional(StudentPlaceVo),
});
export type StudiedRow = v.InferOutput<typeof StudiedRowVo>;

/** Строка ментору о том, кто сегодня не занимался. */
export const AbsentRowVo = v.object({
  ...DayPersonVo.entries,
  place: v.optional(StudentPlaceVo),
  lastStep: v.optional(
    v.pipe(
      v.object({
        day: F.string('День школы — ГГГГ-ММ-ДД'),
        isYesterday: F.boolean('Этот день — вчера'),
      }),
      v.description('Последний свой шаг; шагов ещё не было — нет поля'),
    ),
  ),
});
export type AbsentRow = v.InferOutput<typeof AbsentRowVo>;

/** Работа студента за отрезок. */
export type StudentWork = {
  readonly studentId: string;
  readonly userId: string;
  readonly work: StudyWork;
};

/** Сводка дня потока: что сказать каждому занимавшемуся и что — ментору. */
export type StreamDaySummary = {
  readonly streamTitle: string;
  readonly mentorId: string;
  /** Занимавшиеся и те, от кого занятий ждали (`StudyDayDqs`). */
  readonly total: number;
  /** Сколько из `total` занимались вчера. */
  readonly studiedYesterday: number;
  /** Сводки студентам. */
  readonly students: StudentDaySummary[];
  /** Ментору — занимавшиеся: больше шагов — выше. */
  readonly studied: StudiedRow[];
  /** Ментору — остальные: последний шаг недавно — выше. */
  readonly absent: AbsentRow[];
};

/** Вход создания дня: id выводит прикладной слой (ARC-02). */
export type CreateStudyDay = {
  readonly uuid: string;
  readonly streamId: string;
  readonly day: string;
};

/** Что с записью дня в polis. */
export type DayReportStatus = (typeof DAY_REPORT_STATUSES)[number];

/** Отметка о записи в polis: что с ней и кто просил стереть. */
export type DayReport = v.InferOutput<typeof DayReportVo>;

/** Что ответил polis на запись: лежит, не примет или стёрта. */
export type ReportSettlement = 'sent' | 'skipped' | 'erased';

/** `changed` — отметка записи изменена, `unchanged` — менять нечего. */
export type ReportMarkOutcome = 'changed' | 'unchanged';

/** `sent` — сводка ушла этим вызовом, `unchanged` — ушла раньше. */
export type SendSummaryOutcome = 'sent' | 'unchanged';
