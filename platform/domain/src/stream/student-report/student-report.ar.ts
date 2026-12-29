import {
  Aggregate,
  AggregateDef,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import { ReportMark } from '../study-day/report-mark';
import type {
  DayReport,
  DayReportStatus,
  ReportMarkOutcome,
  ReportSettlement,
} from '../study-day/study-day.types';
import { StudentReportState } from './student-report.state';
import type {
  CreateStudentReport,
  ReportPeriod,
  StudentReportKind,
} from './student-report.types';

export const StudentReportArDef = AggregateDef.define({
  name: 'student-report',
  label: 'Запись о дне или неделе студента',
  description:
    'Что с записью школы о дне или неделе студента в polis — в цели учебного проекта или в цели студента: ждёт, лежит, просят стереть, стёрта.',
  state: StudentReportState,
  events: {},
  errors: {},
});

const PERIODS: Readonly<Record<StudentReportKind, ReportPeriod>> = {
  projectDay: 'day',
  studentDay: 'day',
  projectWeek: 'week',
  studentWeek: 'week',
};
const KINDS = Object.keys(PERIODS) as readonly StudentReportKind[];

/**
 * Агрегат записи о дне или неделе студента: рождается, когда школа начинает писать, и
 * помнит, чем это кончилось. Свой, а не поле `StudyDayAr`: версия без него
 * переписала бы дни потоков и потеряла просьбы стереть.
 *
 * @see student-report.ar.test.ts
 */
export class StudentReportAr extends Aggregate<typeof StudentReportArDef> {
  private constructor(state: StudentReportState) {
    super(StudentReportArDef, state);
  }

  /** Школа начинает писать — до вызова polis: потерянный ответ повторится. */
  static create(
    { uuid, ...place }: CreateStudentReport,
    at: Timestamp,
  ): Result<StudentReportAr, never> {
    return ok(
      new StudentReportAr({
        ...StudentReportAr.newState(uuid, at),
        ...place,
        report: { status: 'pending' },
      }),
    );
  }

  /** Восстановление из хранилища — запись разобрана `StudentReportArDef.state`. */
  static restore(snapshot: StudentReportState): StudentReportAr {
    return new StudentReportAr(snapshot);
  }

  /** Куда запись; `undefined` — род незнаком, запись вела более новая версия. */
  kind(): StudentReportKind | undefined {
    return KINDS.find((it) => it === (this.state.kind ?? 'projectDay'));
  }

  /** За какой срок запись: дни и недели ведут разные задания. */
  period(): ReportPeriod | undefined {
    const kind = this.kind();
    return kind && PERIODS[kind];
  }

  /** Начата `v0.40.0` или раньше: с ней могли уйти минуты дня. */
  isFromEarlierVersion(): boolean {
    return this.state.kind === undefined;
  }

  reportStatus(): DayReportStatus {
    return this.state.report.status;
  }

  /** Ждёт ли запись действия школы: начата или ждёт стирания. */
  isAwaitingPolis(): boolean {
    if (this.kind() === undefined) return false;
    return new ReportMark(this.state.report).isAwaiting();
  }

  /** Ответ polis: на начатую запись или на стирание (`erased`). */
  settleReport(
    settlement: ReportSettlement,
    at: Timestamp,
  ): Result<ReportMarkOutcome, never> {
    return this.mark(new ReportMark(this.state.report).settled(settlement), at);
  }

  private mark(
    report: DayReport | undefined,
    at: Timestamp,
  ): Result<ReportMarkOutcome, never> {
    if (report === undefined) return ok('unchanged');
    return this.change(at, (draft) => {
      draft.report = report;
      return ok('changed');
    });
  }
}
