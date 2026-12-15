import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamErrors } from '../../stream/stream.errors';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentPolicy } from '../student.policy';
import { CurrentStepVo } from '../student.types';

/**
 * Простой записи — одно чтение для карточек дел «Учёба стоит» и «не
 * занимается» и «Нового дела» обоих видов: дни, ждут ли дела (правило
 * `StudentAr`), отметки обхода, решение «Оставить», прогресс и текущий шаг.
 * Запись должна относиться к потоку `streamId` — иначе `NOT_FOUND`.
 */
export const GetStudentIdleUcDef = UseCaseDef.define({
  name: 'getStudentIdle',
  label: 'Простой студента',
  description:
    'Простой записи студента для дел «Учёба стоит» и «не занимается»: дни без занятий, ждут ли дела, когда сообщено студенту и ментору, решение «Оставить», прогресс и текущий шаг. Видят сам студент и ментор потока.',
  type: 'query',
  aggregate: StudentArDef,
  callers: ['user'],
  policy: StudentPolicy.rules.canSeeIdle,
  visible: true,
  input: v.object({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи студента'),
  }),
  output: v.object({
    studentId: F.uuid('записи студента'),
    userId: F.uuid('студента'),
    streamId: F.uuid('потока'),
    days: F.int('полных дней без активности на момент запроса'),
    stalled: F.boolean('дело «Учёба стоит» ждёт студента'),
    idle: F.boolean('дело «не занимается» ждёт ментора'),
    studentNoticedAt: v.optional(
      F.timestamp('когда студенту сообщено о простое'),
    ),
    mentorNoticedAt: v.optional(
      F.timestamp('когда ментору сообщено о простое'),
    ),
    keep: v.pipe(
      v.optional(
        v.object({
          at: F.timestamp('решения «Оставить»'),
          until: v.optional(
            F.timestamp('с какого момента напомнить; нет — без срока'),
          ),
        }),
      ),
      v.description(
        'Решение ментора «Оставить»; нет — не решал в этот простой',
      ),
    ),
    progress: v.pipe(
      v.object({
        completed: F.int('завершённых шагов программы'),
        total: F.int('шагов программы'),
      }),
      v.description('Прогресс по программе потока'),
    ),
    next: v.pipe(
      v.optional(CurrentStepVo),
      v.description('Текущий шаг живой записи; программа пройдена — пусто'),
    ),
  }),
  errors: [StudentErrors.NOT_FOUND, StreamErrors.NOT_FOUND],
});
