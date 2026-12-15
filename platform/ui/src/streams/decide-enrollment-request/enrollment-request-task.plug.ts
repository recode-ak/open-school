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
import { F } from 'dmg-core';
import { PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import {
  ENROLLMENT_APPROVE_CONFIRM,
  ENROLLMENT_DECISION_HINTS,
} from '../shared/enrollment-request-data';
import { REQUEST_DECIDED_NOTES } from '../shared/request-decided-data';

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
 * Вклад потоков в «Мои задачи» (место «вид дела», ключ — вид задачи заявки в
 * идущий поток): заявка, которая ждёт решения ментора потока. Читает то же,
 * что экран заявки (список ждущих — чтение ментора). «Принять» — с тем же
 * подтверждением, что у экрана заявки; «Отклонить» — с обязательной
 * причиной. Заметки — итог с именем подавшего и «уже решено» по коду отказа;
 * правила одобрения (поток завершён, шагов нет) — заметкой, дело остаётся.
 */
export const EnrollmentRequestTaskPlugDef = PlugDef.define({
  name: 'enrollmentRequestTask',
  label: 'Заявка в идущий поток',
  description:
    'Дело «Моих задач»: заявка в идущий поток ждёт решения ментора — принять или отклонить с причиной.',
  socket: TaskKindSocketDef,
  key: STREAM_TASK_KINDS.enrollmentRequest,
  reads: [ListEnrollmentRequestsUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    streamId: F.uuid('потока — адрес решения'),
    studentId: F.uuid('записи-заявки — адрес решения'),
    name: v.pipe(
      v.string(),
      v.description('Имя подавшего; профиля нет — «Студент»'),
    ),
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
  }),
  texts: {
    title: '📨 {name} просится в поток «{streamTitle}»',
    lines: ['Поток уже идёт — без твоего решения человек ждёт.'],
    notice: '{name} просится в поток «{streamTitle}»',
  },
  variants: {
    approve: {
      label: '✅ Принять',
      description:
        'Принимает заявку: человек начинает учиться в потоке с первого шага, ему уходит сообщение; на месте карточки — следующее дело с заметкой итога.',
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
        'Отклоняет заявку с причиной, которую увидит подавший; он может подать заявку снова. Подтверждение — ввод причины, пропуска нет; на месте карточки — следующее дело с заметкой итога.',
      hint: ENROLLMENT_DECISION_HINTS.decline,
      effect: 'напишешь причину, человек её получит',
      uc: DeclineEnrollmentRequestUcDef,
      fields: ['reason'],
      done: '❌ Заявка отклонена: {name} получит причину.',
      catches: ALREADY_DECIDED,
    },
  },
});
