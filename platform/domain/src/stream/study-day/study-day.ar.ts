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

export const StudyDayArDef = AggregateDef.define({
  name: 'study-day',
  label: 'Учебный день потока',
  description:
    'Что школа уже сделала с днём потока: одна запись на поток и день. Ушла ли вечерняя сводка и что с записью дня в polis.',
  state: StudyDayState,
  events: StudyDayEvents,
  errors: {},
});

/**
 * Агрегат учебного дня потока: держит правило «одна сводка на поток в день».
 * Отметка и события уходят одной записью, поэтому повтор прогона и перезапуск
 * второй сводки не дают. Что в сводке, решает `StudyDayDqs`. Часы — параметр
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

  /** Что с записью дня в polis; записи не начинали — `undefined`. */
  reportStatus(): DayReportStatus | undefined {
    return this.state.report?.status;
  }

  /** Ждёт ли запись дня действия школы: начата или просят стереть. */
  isAwaitingPolis(): boolean {
    return new ReportMark(this.state.report).isAwaiting();
  }

  // ── Запись ──

  /** Школа начинает писать итог дня в polis; отметка уже есть — `unchanged`. */
  beginReport(at: Timestamp): Result<ReportMarkOutcome, never> {
    return this.mark(new ReportMark(this.state.report).begun(), at);
  }

  /** Ответ polis: на начатую запись или на стирание (`erased`). */
  settleReport(
    settlement: ReportSettlement,
    at: Timestamp,
  ): Result<ReportMarkOutcome, never> {
    return this.mark(new ReportMark(this.state.report).settled(settlement), at);
  }

  /** Просьба ментора стереть запись дня; стирает ночное задание. */
  askErase(by: string, at: Timestamp): Result<ReportMarkOutcome, never> {
    return this.mark(new ReportMark(this.state.report).asked(by), at);
  }

  /**
   * Сводка дня: событие на каждого студента и одно о потоке, в пустой день —
   * только оно. Уже ушла — `unchanged`, без записи и событий.
   */
  sendSummary(
    summary: StreamDaySummary,
    at: Timestamp,
  ): Result<SendSummaryOutcome, never> {
    if (this.isSummarySent()) return ok('unchanged');
    return this.change(at, (draft, emit) => {
      draft.summarySentAt = at;
      const { streamId, day } = this.state;
      const place = { studyDayId: this.uuid, streamId, day };
      const { streamTitle } = summary;
      for (const student of summary.students) {
        emit(
          StudyDayEvents.studentSummaryDue.make({
            ...place,
            streamTitle,
            ...student,
          }),
        );
      }
      emit(
        StudyDayEvents.streamSummaryDue.make({
          ...place,
          streamTitle,
          mentorId: summary.mentorId,
          total: summary.total,
          // Среднее — только самому студенту: ментору сводка не сравнивает
          students: summary.students.map(({ average, ...row }) => row),
        }),
      );
      return ok('sent');
    });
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
