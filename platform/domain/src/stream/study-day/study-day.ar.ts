import {
  Aggregate,
  AggregateDef,
  ok,
  type Result,
  type Timestamp,
} from 'dmg-core';
import { StudyDayEvents } from './study-day.events';
import { StudyDayState } from './study-day.state';
import type {
  CreateStudyDay,
  SendSummaryOutcome,
  StreamDaySummary,
} from './study-day.types';

export const StudyDayArDef = AggregateDef.define({
  name: 'study-day',
  label: 'Учебный день потока',
  description:
    'Что школа уже сделала с днём потока: одна запись на поток и день. Сейчас — ушла ли вечерняя сводка.',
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

  // ── Запись ──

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
}
