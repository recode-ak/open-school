import {
  Aggregate,
  AggregateDef,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import { ReportMark } from './report-mark';
import { StudyDayEvents } from './study-day.events';
import { StudyDayState } from './study-day.state';
import type {
  CreateStudyDay,
  DayReport,
  DayReportStatus,
  ReportMarkOutcome,
  ReportSettlement,
  SendSummaryOutcome,
  StreamDaySummary,
} from './study-day.types';
import type { StreamWeekSummary, SummaryWeek } from './study-week.types';

export const StudyDayArDef = AggregateDef.define({
  name: 'study-day',
  label: 'Учебный день потока',
  description:
    'Что школа уже сделала с днём потока: одна запись на поток и день. Ушла ли вечерняя сводка, а в понедельник — сводка прошедшей недели, и что с записями дня и прошедшей недели в polis.',
  state: StudyDayState,
  events: StudyDayEvents,
  errors: {},
});

/**
 * Агрегат учебного дня потока: держит правило «одна сводка на поток в день», а
 * в понедельник — и «одна сводка о прошедшей неделе».
 * Отметка и события уходят одной записью, поэтому повтор прогона и перезапуск
 * второй сводки не дают. Что в сводке, решают `StudyDayDqs` и
 * `StudyWeekDqs`. Часы — параметр
 * `at` (DOM-14).
 *
 * @see study-day.ar.test.ts — сводка, пустой день, повтор
 */
export class StudyDayAr extends Aggregate<typeof StudyDayArDef> {
  private constructor(state: StudyDayState) {
    super(StudyDayArDef, state);
  }

  /** Новый день: школа с ним ещё ничего не делала. */
  static create(
    { uuid, streamId, day }: CreateStudyDay,
    at: Timestamp,
  ): Result<StudyDayAr, never> {
    return ok(
      new StudyDayAr({ ...StudyDayAr.newState(uuid, at), streamId, day }),
    );
  }

  /** Восстановление из хранилища — запись разобрана `StudyDayArDef.state`. */
  static restore(snapshot: StudyDayState): StudyDayAr {
    return new StudyDayAr(snapshot);
  }

  // ── Вопросы ──

  /** Ушла ли вечерняя сводка этого дня. */
  isSummarySent(): boolean {
    return this.state.summarySentAt !== undefined;
  }

  /** Ушла ли в этот понедельник сводка прошедшей недели. */
  isWeekSummarySent(): boolean {
    return this.state.weekSummarySentAt !== undefined;
  }

  /** Что с записью дня в polis; записи не начинали — `undefined`. */
  reportStatus(): DayReportStatus | undefined {
    return this.state.report?.status;
  }

  /** Ждёт ли запись дня действия школы: начата или ждёт стирания. */
  isAwaitingPolis(): boolean {
    return new ReportMark(this.state.report).isAwaiting();
  }

  /** Что с записью прошедшей недели в polis; не начинали — `undefined`. */
  weekReportStatus(): DayReportStatus | undefined {
    return this.state.weekReport?.status;
  }

  /** Начата ли запись прошедшей недели и не подтверждена. */
  isWeekAwaitingPolis(): boolean {
    return new ReportMark(this.state.weekReport).isAwaiting();
  }

  // ── Запись ──

  /** Школа начинает писать итог дня в polis; отметка уже есть — `unchanged`. */
  beginReport(at: Timestamp): Result<ReportMarkOutcome, never> {
    return this.mark('report', new ReportMark(this.state.report).begun(), at);
  }

  /** Ответ polis: на начатую запись или на стирание (`erased`). */
  settleReport(
    settlement: ReportSettlement,
    at: Timestamp,
  ): Result<ReportMarkOutcome, never> {
    const settled = new ReportMark(this.state.report).settled(settlement);
    return this.mark('report', settled, at);
  }

  /** То же о прошедшей неделе — в записи понедельника после неё. */
  beginWeekReport(at: Timestamp): Result<ReportMarkOutcome, never> {
    const begun = new ReportMark(this.state.weekReport).begun();
    return this.mark('weekReport', begun, at);
  }

  /** Ответ polis на начатую запись недели. */
  settleWeekReport(
    settlement: ReportSettlement,
    at: Timestamp,
  ): Result<ReportMarkOutcome, never> {
    const settled = new ReportMark(this.state.weekReport).settled(settlement);
    return this.mark('weekReport', settled, at);
  }

  /**
   * Сводка дня: событие на каждого студента и одно о потоке, в пустой день —
   * только оно. Заниматься некому (все на паузе или прошли программу) — о
   * потоке не говорим. Уже ушла — `unchanged`, без записи и событий.
   */
  sendSummary(
    { students, ...stream }: StreamDaySummary,
    at: Timestamp,
  ): Result<SendSummaryOutcome, never> {
    if (this.isSummarySent()) return ok('unchanged');
    return this.change(at, (draft, emit) => {
      draft.summarySentAt = at;
      const { streamId, day } = this.state;
      const place = { studyDayId: this.uuid, streamId, day };
      const { streamTitle } = stream;
      for (const student of students) {
        emit(
          StudyDayEvents.studentSummaryDue.make({
            ...place,
            streamTitle,
            ...student,
          }),
        );
      }
      if (stream.total > 0) {
        emit(StudyDayEvents.streamSummaryDue.make({ ...place, ...stream }));
      }
      return ok('sent');
    });
  }

  /**
   * Сводка прошедшей недели: событие на каждого учившегося и одно о потоке;
   * учиться было некому — о потоке не говорим. Уже ушла — `unchanged`, без
   * записи и событий.
   */
  sendWeekSummary(
    week: SummaryWeek,
    { students, projects, ...stream }: StreamWeekSummary,
    at: Timestamp,
  ): Result<SendSummaryOutcome, never> {
    if (this.isWeekSummarySent()) return ok('unchanged');
    return this.change(at, (draft, emit) => {
      draft.weekSummarySentAt = at;
      const about = {
        studyDayId: this.uuid,
        streamId: this.state.streamId,
        firstDay: week.firstDay,
        lastDay: week.lastDay,
        streamTitle: stream.streamTitle,
      };
      for (const student of students) {
        emit(
          StudyDayEvents.studentWeekSummaryDue.make({
            ...about,
            projects,
            ...student,
          }),
        );
      }
      if (stream.total > 0) {
        emit(StudyDayEvents.streamWeekSummaryDue.make({ ...about, ...stream }));
      }
      return ok('sent');
    });
  }

  private mark(
    field: 'report' | 'weekReport',
    report: DayReport | undefined,
    at: Timestamp,
  ): Result<ReportMarkOutcome, never> {
    if (report === undefined) return ok('unchanged');
    return this.change(at, (draft) => {
      draft[field] = report;
      return ok('changed');
    });
  }
}
