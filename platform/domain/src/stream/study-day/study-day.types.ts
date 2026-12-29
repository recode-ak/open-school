import { F, type Timestamp } from 'dmg-core';
import * as v from 'valibot';
import type { DAY_REPORT_STATUSES, DayReportVo } from './study-day.state';

/**
 * Отрезок дня `[from, to)`: конец в отрезок не входит — шаг, сделанный ровно
 * в 22:00, относится уже к следующему отрезку, а не к обоим.
 */
export type DaySpan = {
  readonly from: Timestamp;
  readonly to: Timestamp;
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

/**
 * Что из вчерашнего войдёт в сегодняшнюю сводку: `whole` — весь день, сводки
 * вчера не было; `late` — после 22:00, шагов до них не было; `more` — после 22:00
 * сверх шагов, о которых вчерашняя сводка уже сказала.
 */
export const YESTERDAY_PARTS = ['whole', 'late', 'more'] as const;

export const YesterdayWorkVo = v.pipe(
  v.object({
    part: F.picklist(YESTERDAY_PARTS, 'какая часть вчерашнего дня'),
    steps: F.int('Своих шагов за эту часть'),
    minutes: F.int('Полных минут в занятиях за эту часть'),
  }),
  v.description('Вчерашнее, о котором сводка ещё не говорила'),
);
export type YesterdayWork = v.InferOutput<typeof YesterdayWorkVo>;

/** Строка сводки о студенте: сегодняшнее, вчерашний остаток или оба. */
export const StudentDayVo = v.object({
  studentId: F.uuid('записи студента'),
  userId: F.uuid('студента'),
  work: v.optional(StudyWorkVo),
  yesterday: v.optional(YesterdayWorkVo),
});
export type StudentDay = v.InferOutput<typeof StudentDayVo>;

/** Работа студента за отрезок. */
export type StudentWork = {
  readonly studentId: string;
  readonly userId: string;
  readonly work: StudyWork;
};

/** Строка сводки студенту — со своим средним; ментору среднее не говорим. */
export type StudentDaySummary = StudentDay & {
  /** Шагов в среднем за день занятий; дней мало — поля нет. */
  readonly average?: number;
};

/** Сводка дня потока: сколько учится и кто занимался, порядок — как в сообщении. */
export type StreamDaySummary = {
  readonly streamTitle: string;
  readonly mentorId: string;
  readonly total: number;
  readonly students: readonly StudentDaySummary[];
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
