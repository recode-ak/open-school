import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamErrors } from '../../stream/stream.errors';
import { StudentArDef } from '../student.ar';
import { StudentErrors } from '../student.errors';
import { StudentPolicy } from '../student.policy';
import { CurrentStepVo, KeepEndsVo } from '../student.types';
import { PauseEndsVo, PauseStateVo } from '../study-pauses.types';

/**
 * Простой записи — одно чтение для карточек задач «Учёба стоит» и «не
 * занимается» и «Новой задачи» обоих видов: дни, ждут ли задачи (правило
 * `StudentAr`), отметки обхода, решение «Напомнить позже» и сроки его кнопок
 * (`StudentAr.keepEnds`, К3), прогресс, текущий шаг и
 * прогноз цепочки срока (`StudentAr.lapseOutlook`), пауза и последние дни
 * готовых сроков паузы (`StudentAr.pauseState`, `pauseEnds`), пауза простоя
 * и когда узнает ментор (`StudentAr.idleState`), с какого дня паузы и какой
 * день ему сообщается (`StudentAr.pauseMentor`).
 * Запись должна относиться к потоку `streamId` — иначе `NOT_FOUND`.
 */
export const GetStudentIdleUcDef = UseCaseDef.define({
  name: 'getStudentIdle',
  label: 'Простой студента',
  description:
    'Простой записи студента для задач «Учёба стоит» и «не занимается»: дни без занятий (без дней паузы), ждут ли задачи, когда сообщено студенту и ментору, решение «Напомнить позже» и сроки его кнопок, прогресс, текущий шаг, даты предупреждения, сообщения ментору о записи и записи «перестал учиться», пауза, последние дни готовых сроков паузы, пауза нынешнего простоя, когда о простое узнает ментор, с какого последнего дня паузы ему придёт сообщение и какой день ему уже сообщён. Видят сам студент и ментор потока.',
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
    days: F.int(
      'полных дней без занятий на момент запроса, без дней паузы; при любом статусе записи',
    ),
    stalled: F.boolean('задача «Учёба стоит» ждёт студента'),
    idle: F.boolean('задача «не занимается» ждёт ментора'),
    studentNoticedAt: v.optional(
      F.timestamp('когда студенту сообщено о простое'),
    ),
    mentorNoticedAt: v.optional(
      F.timestamp('когда ментору сообщено о простое'),
    ),
    keep: v.pipe(
      v.optional(
        v.object({
          at: F.timestamp('решения «Напомнить позже»'),
          until: v.optional(
            F.timestamp('с какого момента напомнить; нет — без срока'),
          ),
        }),
      ),
      v.description(
        'Решение ментора «Напомнить позже»; нет — не решал в этот простой',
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
    lapse: v.pipe(
      v.optional(
        v.object({
          warnAt: F.timestamp(
            'предупреждения студенту: было (warned) или ближайший обход по правилу',
          ),
          warned: F.boolean('предупреждение студенту в этот простой было'),
          mentorAt: F.timestamp(
            'сообщения ментору о записи: было или ближайший обход через 2 дня после предупреждения студенту; совпал с mentorLearnsAt — в тот день ментору придёт сообщение о записи, а не задача',
          ),
          recordAt: F.timestamp(
            'записи «перестал учиться», если учёба так и будет стоять',
          ),
        }),
      ),
      v.description(
        'Даты цепочки срока без занятий; на паузе — как если бы не вернулся к её концу (К6); нет — учёба не идёт или неизвестно начало простоя',
      ),
    ),
    mentorLearnsAt: v.optional(
      F.timestamp(
        'когда о простое узнает ментор, если учёба так и будет стоять: обход 7-го дня без занятий, на паузе и после паузы в простое — через 2 полных дня после её конца; нет — ментору сообщено или учёба не идёт',
      ),
    ),
    mentorFromLastDay: v.optional(
      F.string(
        'С какого последнего дня паузы ментор получит сообщение (продлеваемой или новой) — ГГГГ-ММ-ДД, не раньше сегодня; нет — паузу взять нельзя',
      ),
    ),
    mentorToldLastDay: v.optional(
      F.string(
        'Последний день продлеваемой паузы, сообщённый ментору — ГГГГ-ММ-ДД; сдвиг конца ему сообщается; нет — не сообщали',
      ),
    ),
    notStartedDays: v.optional(
      F.int(
        'Записан до запуска и с запуска ни одного занятия: суток от запуска вверх — текст «поток идёт N дн., а учёба ещё не начата»; иначе нет',
      ),
    ),
    pauseInIdleLastDay: v.optional(
      F.string(
        'Последний день паузы, кончившейся сроком в нынешнем простое — ГГГГ-ММ-ДД дня школы; при любом статусе записи',
      ),
    ),
    pause: PauseStateVo,
    ends: v.optional(PauseEndsVo),
    keepEnds: v.optional(KeepEndsVo),
  }),
  errors: [StudentErrors.NOT_FOUND, StreamErrors.NOT_FOUND],
});
