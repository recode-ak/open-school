import {
  DeclineReturnRequestUcDef,
  GetStreamUcDef,
  GetStudentProgressUcDef,
  ListEnrollmentRequestsUcDef,
  ReinstateStudentUcDef,
  STREAM_TASK_KINDS,
  StreamErrors,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import { REQUEST_DECIDED_NOTES } from '../shared/request-decided-data';
import {
  RETURN_APPROVE_CONFIRM,
  RETURN_DECISION_HINTS,
  RETURN_DECISION_TEXTS,
  ReturnDecisionFields,
} from '../shared/return-request-data';

/** Запись или поток пропали — решать уже нечего. */
const GONE = [
  { error: StudentErrors.NOT_FOUND, note: REQUEST_DECIDED_NOTES.decided },
  { error: StreamErrors.NOT_FOUND, note: REQUEST_DECIDED_NOTES.decided },
];

/**
 * Заметки «уже решено» по коду отказа домена (гонка, план leave-return § 7),
 * «Мои задачи» перечитываются: «Принять» — человека уже вернули кнопкой
 * карточки (`NOT_ABANDONED`); «Отклонить» — просьбу уже решили
 * (`RETURN_NOT_PENDING`).
 */
const APPROVE_DECIDED = [
  { error: StudentErrors.NOT_ABANDONED, note: REQUEST_DECIDED_NOTES.decided },
  ...GONE,
];
const DECLINE_DECIDED = [
  {
    error: StudentErrors.RETURN_NOT_PENDING,
    note: REQUEST_DECIDED_NOTES.decided,
  },
  ...GONE,
];

/**
 * Вклад потоков в «Мои задачи» (место «вид задачи», ключ — вид задачи «просится
 * обратно»): ушедший просится обратно в идущий поток, решает ментор. Читает
 * то же, что экран просьбы: список ждущих (`listEnrollmentRequests` — чтение
 * ментора: день ухода и прошлый отказ), поток, имя, прогресс и как ушёл
 * (`getStudentProgress`). «Принять» — возврат `reinstateStudent` с
 * подтверждением; «Отклонить» — с обязательной причиной. Заметки — итог с
 * именем и «уже решено» по коду отказа; поток перестал идти — заметка
 * отказа возврата, задача остаётся.
 */
export const ReturnRequestTaskPlugDef = PlugDef.define({
  name: 'returnRequestTask',
  label: 'Просьба вернуться в поток',
  description:
    'Задача «Моих задач»: ушедший просится обратно в идущий поток — принять (продолжит с того же шага) или отклонить с причиной.',
  socket: TaskKindSocketDef,
  key: STREAM_TASK_KINDS.returnRequest,
  reads: [
    ListEnrollmentRequestsUcDef,
    GetStreamUcDef,
    GetUsersByIdsUcDef,
    GetStudentProgressUcDef,
  ],
  data: v.object(ReturnDecisionFields),
  texts: {
    title: RETURN_DECISION_TEXTS.title,
    lines: [RETURN_DECISION_TEXTS.line],
    facts: [
      { by: 'left.how', cases: RETURN_DECISION_TEXTS.left },
      { when: 'lastDecline', text: RETURN_DECISION_TEXTS.lastDecline },
      { when: 'progress', text: RETURN_DECISION_TEXTS.progress },
    ],
    // Без точки в конце: её ставит «Новая задача».
    notice: '{name} просится обратно в поток «{streamTitle}»',
  },
  variants: {
    approve: {
      label: '✅ Принять',
      description:
        'Возвращает человека в поток (`reinstateStudent`): продолжит с того же шага, прогресс сохранён, ему уходит сообщение; на месте карточки — следующая задача с заметкой итога.',
      hint: RETURN_DECISION_HINTS.approve,
      effect: RETURN_DECISION_TEXTS.approveEffect,
      uc: ReinstateStudentUcDef,
      confirm: RETURN_APPROVE_CONFIRM,
      done: RETURN_DECISION_TEXTS.approved,
      catches: [
        ...APPROVE_DECIDED,
        {
          error: StudentErrors.RETURN_CLOSED,
          note: StudentErrors.RETURN_CLOSED.label,
        },
      ],
    },
    decline: {
      label: '❌ Отклонить',
      description:
        'Отклоняет просьбу с причиной, которую увидит человек; попроситься снова он может. Подтверждение — ввод причины; на месте карточки — следующая задача с заметкой итога.',
      hint: RETURN_DECISION_HINTS.decline,
      effect: RETURN_DECISION_TEXTS.declineEffect,
      uc: DeclineReturnRequestUcDef,
      fields: ['reason'],
      done: RETURN_DECISION_TEXTS.declined,
      catches: DECLINE_DECIDED,
    },
  },
});
