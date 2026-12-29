import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { APP_TASK_CALLS } from '../../app-task-calls.const';
import { StreamErrors } from '../../stream/stream.errors';
import { PauseTermVo } from '../../study-term';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentPolicy } from '../student.policy';
import { StudentRules } from '../student.rules';

/**
 * «Взять паузу»: паузу берёт только сам студент (`canPause`). Одна операция
 * на «взять» и «продлить» (и в день после паузы, и после занятия сегодня):
 * что выйдет, решает `StudentAr.takePause` по концу, который видел человек
 * (`seenUntil`); срок `term` разбирает `StudyTerm` (схема входа) или
 * `asBefore` — «как было»; конец — начало дня школы через N дней; факты — как
 * у обхода. Пауза заходит за день задачи ментору или сдвинут сообщённый ему
 * конец — тем же изменением `pauseReported` (правило 11), в выходе `mentor`.
 */
export const TakePauseUcDef = UseCaseDef.define({
  name: 'takePause',
  label: 'Взять паузу в учёбе',
  description:
    'Студент берёт паузу в учёбе на срок (1d–90d) или продлевает идущую или кончившуюся сегодня (после занятия — и «как было»): пока пауза идёт, о простое не пишут. Паузу берёт только сам студент. Если пауза заходит за день, когда ментору пришла бы задача «не занимается», или сдвинулся сообщённый ему конец, ментору сообщается. Дни пауз за поток — не больше срока без занятий потока. Отказ, если студент не учится, поток не начался, программа пройдена, идёт занятие, пауза уже изменилась или срок больше остатка.',
  type: 'command',
  aggregate: StudentArDef,
  visible: true,
  callers: ['user'],
  policy: StudentPolicy.rules.canPause,
  rules: [StudentRules.rules.noBegun],
  input: v.object({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи студента'),
    term: v.pipe(
      v.union([PauseTermVo, v.literal('asBefore')]),
      v.description(
        'Срок паузы (1w, 10d; от 1d до 90d) или asBefore — «как было»: прежний конец паузы, кончившейся занятием сегодня',
      ),
    ),
    seenUntil: v.optional(
      F.timestamp(
        'конца продлеваемой паузы (идёт или кончилась сегодня), который видел человек; нет — паузы не видел',
      ),
    ),
  }),
  output: v.object({
    result: F.picklist(
      ['taken', 'extended'],
      'Что вышло: новая пауза или продление идущей',
    ),
    until: F.timestamp('конца паузы: начало дня школы после последнего дня'),
    lastDay: F.string('Последний день паузы — ГГГГ-ММ-ДД дня школы'),
    mentor: F.picklist(
      ['none', 'first', 'moved'],
      'Что сообщено ментору: ничего (короткая пауза, ниже порога, «как было»), о паузе впервые или сдвиг сообщённого конца — событие pauseReported',
    ),
    lapseAfter: v.pipe(
      v.optional(
        v.object({
          warnAt: F.timestamp(
            'предупреждения о записи «перестал учиться», если не вернётся к концу паузы',
          ),
          recordAt: F.timestamp(
            'записи «перестал учиться», если не вернётся к концу паузы',
          ),
        }),
      ),
      v.description(
        'Даты цепочки после паузы — моменты обхода; есть, если до паузы было предупреждение о записи',
      ),
    ),
  }),
  errors: [
    StudentErrors.POLIS_PENDING,
    StudentErrors.NOT_FOUND,
    StreamErrors.NOT_FOUND,
    StudentErrors.NOT_STUDYING,
    StudentErrors.STREAM_NOT_STARTED,
    StudentErrors.AWAITS_OUTCOME,
    StudentErrors.SESSION_RUNNING,
    StudentErrors.PAUSE_CHANGED,
    StudentErrors.PAUSE_TOO_LONG,
  ],
  emits: [
    StudentEvents.pauseTaken,
    StudentEvents.pauseExtended,
    StudentEvents.pauseReported,
  ],
  calls: [...APP_TASK_CALLS],
});
