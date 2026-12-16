import type { Timestamp } from 'dmg-core';
import type { StreamState } from './stream.state';
import type { EditableField, StreamEdit } from './stream-edit.types';

/** Тексты потока и место встречи: правятся, пока поток не в архиве. */
const TEXT_FIELDS = [
  'title',
  'description',
  'venue',
  'goal',
  'result',
  'rules',
  'targetAudience',
  'additional',
] as const satisfies readonly EditableField[];

/** Поля с замком по статусу: дата — только в наборе, слово — в наборе и пока поток идёт. */
const ENROLLMENT_GATED_FIELDS = [
  'startDate',
  'enrollmentKey',
] as const satisfies readonly EditableField[];

/** Срок без занятий: правится, пока поток в работе (набор или идёт). */
const IDLE_TERM_FIELDS = [
  'idleTermDays',
] as const satisfies readonly EditableField[];

/**
 * Правка потока как значение: какие поля она затронула, какое значение
 * несёт поле и как записать поле в черновик состояния. Замки по статусу и
 * решение «менять или нет» — у `StreamAr.edit`.
 */
export class StreamEditChange {
  private constructor(private readonly change: StreamEdit) {}

  static of(change: StreamEdit): StreamEditChange {
    return new StreamEditChange(change);
  }

  /** Поля, которые правка затронула: прислано всё, кроме `undefined`. */
  touchedFields(): EditableField[] {
    return [
      ...TEXT_FIELDS,
      ...ENROLLMENT_GATED_FIELDS,
      ...IDLE_TERM_FIELDS,
    ].filter((field) => this.change[field] !== undefined);
  }

  /** Значение поля правки: `null` — поле убрать, `undefined` — не прислано. */
  value(field: EditableField): string | Timestamp | undefined {
    return this.change[field] ?? undefined;
  }

  /**
   * Пишет поле правки в черновик; `null` у необязательного поля убирает ключ
   * совсем, а не оставляет его пустым. По полям явно: ключ из объединения
   * литералов в состояние не пишется без `as`.
   */
  writeField(draft: StreamState, field: EditableField, at: Timestamp): void {
    const change = this.change;
    switch (field) {
      case 'title':
        draft.title = change.title ?? draft.title;
        return;
      case 'description':
        draft.description = change.description ?? draft.description;
        return;
      case 'startDate':
        draft.startDate = change.startDate ?? draft.startDate;
        return;
      case 'venue':
        if (change.venue === null) delete draft.venue;
        else if (change.venue !== undefined) draft.venue = change.venue;
        return;
      case 'goal':
        if (change.goal === null) delete draft.goal;
        else if (change.goal !== undefined) draft.goal = change.goal;
        return;
      case 'result':
        if (change.result === null) delete draft.result;
        else if (change.result !== undefined) draft.result = change.result;
        return;
      case 'rules':
        if (change.rules === null) delete draft.rules;
        else if (change.rules !== undefined) draft.rules = change.rules;
        return;
      case 'targetAudience':
        if (change.targetAudience === null) delete draft.targetAudience;
        else if (change.targetAudience !== undefined) {
          draft.targetAudience = change.targetAudience;
        }
        return;
      case 'additional':
        if (change.additional === null) delete draft.additional;
        else if (change.additional !== undefined) {
          draft.additional = change.additional;
        }
        return;
      case 'enrollmentKey': {
        const next = change.enrollmentKey;
        if (next === undefined) return;
        if (next === null) delete draft.enrollmentKey;
        else draft.enrollmentKey = next;
        // Момент смены — граница счёта неверных слов
        draft.enrollmentKeyChangedAt = at;
        return;
      }
      case 'idleTermDays':
        draft.idleTermDays = change.idleTermDays ?? draft.idleTermDays;
    }
  }
}
