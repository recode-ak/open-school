import {
  ApproveEnrollmentRequestUcDef,
  DeclineEnrollmentRequestUcDef,
  GetStreamUcDef,
  ListEnrollmentRequestsUcDef,
  STREAM_TASK_KINDS,
  StreamErrors,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { GetRequestQuestionnaireUcDef } from '@o-scl/domain/wish/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import {
  ENROLLMENT_APPROVE_CONFIRM,
  ENROLLMENT_DECISION_HINTS,
} from '../shared/enrollment-request-data';
import { REQUEST_DECIDED_NOTES } from '../shared/request-decided-data';
import { REQUEST_QUESTIONNAIRE_TEXTS } from '../shared/request-questionnaire-data';
import { RequestQuestionnaireScreenDef } from '../view-request-questionnaire/request-questionnaire.screen';

/**
 * Заметки «уже решено» обоих решений по заявке — по коду отказа домена:
 * исход чужого решения заметке не виден.
 */
const ALREADY_DECIDED = [
  {
    error: StudentErrors.REQUEST_NOT_PENDING,
    note: REQUEST_DECIDED_NOTES.decided,
  },
  {
    error: StudentErrors.NOT_FOUND,
    note: REQUEST_DECIDED_NOTES.gone,
  },
  {
    error: StreamErrors.NOT_FOUND,
    note: REQUEST_DECIDED_NOTES.gone,
  },
];

/**
 * Вклад потоков в «На мне» (место «вид задачи», ключ — вид задачи заявки в
 * идущий поток): заявка, которая ждёт решения ментора потока. Читает то же,
 * что экран заявки (список ждущих — чтение ментора). «Принять» — с тем же
 * подтверждением, что у экрана заявки; «Отклонить» — с обязательной
 * причиной. Заметки — итог с именем подавшего и «уже решено» по коду отказа;
 * правила одобрения (поток завершён, шагов нет) — заметкой, задача остаётся.
 * Подавший завершил анкету курса — строка «📝 Анкета курса заполнена» и
 * переход «📝 Анкета» на ответы (сторис `viewRequestQuestionnaire`), стёр ответы —
 * строка об этом без перехода: сведения
 * рядом с задачей, их отказ — карточка без них.
 */
export const EnrollmentRequestTaskPlugDef = PlugDef.define({
  name: 'enrollmentRequestTask',
  label: 'Заявка в идущий поток',
  description:
    'Задача «На мне»: заявка в идущий поток ждёт решения ментора — принять или отклонить с причиной.',
  socket: TaskKindSocketDef,
  key: STREAM_TASK_KINDS.enrollmentRequest,
  reads: [
    ListEnrollmentRequestsUcDef,
    GetStreamUcDef,
    GetUsersByIdsUcDef,
    GetRequestQuestionnaireUcDef,
  ],
  data: v.object({
    streamId: F.uuid('потока — адрес решения'),
    studentId: F.uuid('записи-заявки — адрес решения'),
    name: v.pipe(
      v.string(),
      v.description('Имя подавшего; профиля нет — «Студент»'),
    ),
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    questionnaire: F.boolean(
      'Подавший завершил анкету курса — есть строка анкеты и вариант «📝 Анкета»',
    ),
    questionnaireErased: F.boolean(
      'Подавший завершил анкету курса, а ответы стёр — строка об этом, читать нечего',
    ),
  }),
  texts: {
    title: '📨 {name} просится в поток «{streamTitle}»',
    lines: ['Поток уже идёт — без твоего решения человек ждёт.'],
    facts: [
      { when: 'questionnaire', text: REQUEST_QUESTIONNAIRE_TEXTS.line },
      {
        when: 'questionnaireErased',
        text: REQUEST_QUESTIONNAIRE_TEXTS.erasedLine,
      },
    ],
    notice: '{name} просится в поток «{streamTitle}»',
  },
  variants: {
    approve: {
      label: '✅ Принять',
      description:
        'Принимает заявку: человек начинает учиться в потоке с первого шага, ему уходит сообщение; на месте карточки — следующая задача с заметкой итога.',
      hint: ENROLLMENT_DECISION_HINTS.approve,
      effect: 'начнёт учиться с первого шага и получит сообщение',
      uc: ApproveEnrollmentRequestUcDef,
      confirm: ENROLLMENT_APPROVE_CONFIRM,
      done: '✅ Заявка принята: {name} начинает учиться.',
      catches: [
        ...ALREADY_DECIDED,
        {
          error: StudentErrors.ENROLLMENT_CLOSED,
          note: 'ℹ️ Принять нельзя: поток уже завершён. Заявку можно отклонить.',
        },
        {
          error: StudentErrors.NO_STEPS,
          note: 'ℹ️ Принять нельзя: в программе потока нет шагов. Заявку можно отклонить.',
        },
      ],
    },
    decline: {
      label: '❌ Отклонить',
      description:
        'Отклоняет заявку с причиной, которую увидит подавший; он может подать заявку снова. Подтверждение — ввод причины, пропуска нет; на месте карточки — следующая задача с заметкой итога.',
      hint: ENROLLMENT_DECISION_HINTS.decline,
      effect: 'напишешь причину, человек её получит',
      uc: DeclineEnrollmentRequestUcDef,
      fields: ['reason'],
      done: '❌ Заявка отклонена: {name} получит причину.',
      catches: ALREADY_DECIDED,
    },
    questionnaire: {
      label: '📝 Анкета',
      description:
        'Открывает ответы человека на анкету курса — только чтение; «Назад» возвращает к карточке.',
      hint: 'Прочитать ответы анкеты курса',
      effect: 'откроются ответы человека по вопросам',
      // Переход в свой модуль — на экран `start` сторис `viewRequestQuestionnaire`.
      to: (): readonly AnyScreenDef[] => [RequestQuestionnaireScreenDef],
    },
  },
});
