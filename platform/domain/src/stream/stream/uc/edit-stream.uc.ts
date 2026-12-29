import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { APP_TASK_CALLS } from '../../app-task-calls.const';
import {
  AdditionalVo,
  enrollmentKeyChange,
  enrollmentKeyChangeHint,
  GoalVo,
  ResultVo,
  RulesVo,
  TargetAudienceVo,
  venueChange,
  venueChangeHint,
} from '../../shared/stream-fields';
import { StreamIdleTermVo } from '../../study-term';
import { StreamArDef } from '../stream.ar';
import { StreamErrors } from '../stream.errors';
import { StreamEvents } from '../stream.events';
import { StreamPolicy } from '../stream.policy';
import { StreamRules } from '../stream.rules';
import { StreamState } from '../stream.state';

const { entries } = StreamState;

/**
 * D-57: `expectedVersion` — устаревшая форма не применяется молча.
 *
 * Правка потока: один UC на все изменяемые поля, «не прислано — не менять»,
 * `null` очищает необязательный текст и слово; срок без занятий — строкой
 * `Nd`/`Nw` в границах `STREAM_IDLE_TERM`. Инвариант по статусу (что
 * можно менять) — в `StreamAr.edit`; здесь только «правку делает ментор
 * потока, организатор школы или модератор» и «старт не в прошлом» на
 * изменённый старт.
 */
export const EditStreamUcDef = UseCaseDef.define({
  name: 'editStream',
  label: 'Изменить поток',
  description:
    'Меняет название, тексты, место, момент старта, кодовое слово и срок без занятий потока в пределах, которые допускает его статус. Перенос старта сначала снимает или открывает в polis дело «Запустить поток».',
  type: 'command',
  aggregate: StreamArDef,
  callers: ['user'],
  visible: true,
  policy: StreamPolicy.rules.canEdit,
  rules: [
    StreamRules.rules.noBegunStream,
    StreamRules.rules.startNotInPast,
    StreamRules.rules.titleFree,
  ],
  calls: [...APP_TASK_CALLS],
  input: v.object({
    streamId: entries.uuid,
    title: v.optional(entries.title),
    description: v.optional(entries.description),
    goal: v.pipe(
      v.nullish(GoalVo),
      v.description('Цель обучения; null — очистить'),
    ),
    result: v.pipe(
      v.nullish(ResultVo),
      v.description('Результат обучения; null — очистить'),
    ),
    rules: v.pipe(
      v.nullish(RulesVo),
      v.description('Правила прохождения; null — очистить'),
    ),
    targetAudience: v.pipe(
      v.nullish(TargetAudienceVo),
      v.description('Целевая аудитория; null — очистить'),
    ),
    additional: v.pipe(
      v.nullish(AdditionalVo),
      v.description('Дополнительные материалы; null — очистить'),
    ),
    venue: F.meaning(venueChange, { hint: venueChangeHint }),
    startDate: v.optional(entries.startDate),
    enrollmentKey: F.meaning(enrollmentKeyChange, {
      hint: enrollmentKeyChangeHint,
    }),
    idleTerm: v.optional(StreamIdleTermVo),
    expectedVersion: F.expectedVersion('потока'),
  }),
  output: v.object({
    changed: F.boolean('Правка что-то изменила'),
  }),
  errors: [
    StreamErrors.POLIS_PENDING,
    StreamErrors.NOT_FOUND,
    StreamErrors.START_IN_PAST,
    StreamErrors.TITLE_TAKEN,
    StreamErrors.ENROLLMENT_FIELDS_LOCKED,
    StreamErrors.ENROLLMENT_KEY_CLOSED,
    StreamErrors.IDLE_TERM_CLOSED,
    StreamErrors.ARCHIVED_READONLY,
  ],
  emits: [StreamEvents.startRescheduled],
});
