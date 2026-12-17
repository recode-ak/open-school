import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamErrors } from '../../stream/stream.errors';
import { PauseTermVo } from '../../study-term';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentEvents } from '../student.events';
import { StudentPolicy } from '../student.policy';

/**
 * «Взять паузу»: паузу берёт только сам студент (`canPause`). Одна операция
 * на «взять» и «продлить»: что выйдет, решает `StudentAr.takePause` по концу,
 * который видел человек (`seenUntil`); срок `term` разбирает `StudyTerm`
 * (схема входа), конец — начало дня школы через N дней; факты — как у обхода.
 */
export const TakePauseUcDef = UseCaseDef.define({
  name: 'takePause',
  label: 'Взять паузу в учёбе',
  description:
    'Студент берёт паузу в учёбе на срок (1d–90d) или продлевает идущую: пока пауза идёт, о простое не пишут. Паузу берёт только сам студент. Дни пауз за поток — не больше срока без занятий потока. Отказ, если студент не учится, поток не начался, программа пройдена, идёт занятие, пауза уже изменилась или срок больше остатка.',
  type: 'command',
  aggregate: StudentArDef,
  visible: true,
  callers: ['user'],
  policy: StudentPolicy.rules.canPause,
  input: v.object({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи студента'),
    term: PauseTermVo,
    seenUntil: v.optional(
      F.timestamp(
        'конца идущей паузы, который видел человек; нет — паузы не видел',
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
  }),
  errors: [
    StudentErrors.NOT_FOUND,
    StreamErrors.NOT_FOUND,
    StudentErrors.NOT_STUDYING,
    StudentErrors.STREAM_NOT_STARTED,
    StudentErrors.AWAITS_OUTCOME,
    StudentErrors.SESSION_RUNNING,
    StudentErrors.PAUSE_CHANGED,
    StudentErrors.PAUSE_TOO_LONG,
  ],
  emits: [StudentEvents.pauseTaken, StudentEvents.pauseExtended],
});
