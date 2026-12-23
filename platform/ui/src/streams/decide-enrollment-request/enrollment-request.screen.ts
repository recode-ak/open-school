import {
  ApproveEnrollmentRequestUcDef,
  DeclineEnrollmentRequestUcDef,
  GetStreamUcDef,
  ListEnrollmentRequestsUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import {
  GetTelegramNicksUcDef,
  GetUsersByIdsUcDef,
} from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ProfileScreenDef } from '../../profile/view-profile/profile.screen';
import {
  ENROLLMENT_APPROVE_CONFIRM,
  ENROLLMENT_DECISION_HINTS,
  ENROLLMENT_REQUEST_EXAMPLE,
  EnrollmentRequestFields,
} from '../shared/enrollment-request-data';
import { LONG_STUDENT_NAME } from '../shared/inactivity-data';
import { EnrollmentRequestsScreenDef } from './enrollment-requests.screen';

const { streamId: STREAM, studentId: REQUEST } = ENROLLMENT_REQUEST_EXAMPLE;
const EXAMPLE = ENROLLMENT_REQUEST_EXAMPLE;

/** Подавший заявку в примерах: имя задано, ник есть; `uuid` — человек, а не запись-заявка. */
const APPLICANT = {
  uuid: 'e1a2b3c4-bbbb-4a5b-8c6d-7e8f90a1b2b1',
  name: EXAMPLE.studentName,
  nick: 'aliya_student',
  nameSource: 'given',
} as const;

/**
 * Заявка в идущий поток: ментор решает, пускать ли человека. Заявка — из
 * `ListEnrollmentRequestsUcDef` (нет в списке — решена), имя и поток — из
 * `GetUsersByIdsUcDef` и `GetStreamUcDef`, ник — из `GetTelegramNicksUcDef`. Не-ментору экран закрыт отказом
 * чтения. Гонку решающих ловят `catches`; отказы правил одобрения человек
 * видит текстом. Параметры адреса недоверены.
 */
export const EnrollmentRequestScreenDef = ScreenDef.define({
  name: 'enrollmentRequest',
  label: '📨 Заявка в поток',
  description:
    'Заявка человека в идущий поток: название потока, имя подавшего с ником-ссылкой (без ника — только имя), момент подачи и действия «Принять» с подтверждением, «Отклонить» с обязательной причиной и «Профиль» подавшего; решённая заявка показывает итог. Отказ чтения ника — экран как без ника.',
  hint: 'Реши, принять ли заявку в идущий поток',
  params: v.strictObject({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи-заявки'),
  }),
  reads: [
    GetStreamUcDef,
    ListEnrollmentRequestsUcDef,
    GetUsersByIdsUcDef,
    GetTelegramNicksUcDef,
  ],
  data: v.object(EnrollmentRequestFields),
  actions: {
    approve: {
      label: '✅ Принять',
      description:
        'Принимает заявку: человек начинает учиться в потоке с первого шага, ему уходит сообщение; после решения — список заявок.',
      hint: ENROLLMENT_DECISION_HINTS.approve,
      uc: ApproveEnrollmentRequestUcDef,
      to: (): readonly AnyScreenDef[] => [EnrollmentRequestsScreenDef],
      confirm: ENROLLMENT_APPROVE_CONFIRM,
    },
    decline: {
      label: '❌ Отклонить',
      description:
        'Отклоняет заявку с причиной, которую увидит заявитель; он может подать заявку снова. Без отдельного подтверждения: подтверждением служит ввод причины. После решения — список заявок.',
      hint: ENROLLMENT_DECISION_HINTS.decline,
      uc: DeclineEnrollmentRequestUcDef,
      fields: ['reason'],
      to: (): readonly AnyScreenDef[] => [EnrollmentRequestsScreenDef],
    },
    profile: {
      label: '👤 Профиль',
      description:
        'Профиль подавшего заявку: имя, достижения, связь с ним; видна, пока заявка ждёт решения и профиль прочитан.',
      hint: 'Посмотреть профиль',
      to: (): readonly AnyScreenDef[] => [ProfileScreenDef],
    },
  },
  primary: 'approve',
  catches: [StudentErrors.NOT_FOUND, StudentErrors.REQUEST_NOT_PENDING],
  examples: {
    pending: {
      label: 'Ждёт решения',
      description:
        'Заявка с именем и ником: доступны «Принять», «Отклонить» и «Профиль».',
      params: { streamId: STREAM, studentId: REQUEST },
      data: {
        streamTitle: EXAMPLE.streamTitle,
        applicant: APPLICANT,
        requestedAt: EXAMPLE.requestedAt,
        pending: true,
      },
    },
    noNick: {
      label: 'Без ника',
      description:
        'У подавшего нет ника: строки со ссылкой нет, связаться — через «Профиль».',
      params: { streamId: STREAM, studentId: REQUEST },
      data: {
        streamTitle: EXAMPLE.streamTitle,
        applicant: {
          uuid: APPLICANT.uuid,
          name: APPLICANT.name,
          nameSource: 'given',
        },
        requestedAt: EXAMPLE.requestedAt,
        pending: true,
      },
    },
    temporary: {
      label: 'Временное имя',
      description:
        'Подавший ещё не указал имя: показано как есть — «Без имени».',
      params: { streamId: STREAM, studentId: REQUEST },
      data: {
        streamTitle: EXAMPLE.streamTitle,
        applicant: {
          ...APPLICANT,
          name: 'Алия',
          nameSource: 'default',
        },
        requestedAt: EXAMPLE.requestedAt,
        pending: true,
      },
    },
    noProfile: {
      label: 'Без профиля',
      description: 'Профиля подавшего нет — вид пишет «Студент».',
      params: { streamId: STREAM, studentId: REQUEST },
      data: {
        streamTitle: EXAMPLE.streamTitle,
        requestedAt: EXAMPLE.requestedAt,
        pending: true,
      },
    },
    decided: {
      label: 'Уже рассмотрена',
      description:
        'Заявку уже решили или адрес чужой: строка итога, действий нет.',
      params: { streamId: STREAM, studentId: REQUEST },
      data: {
        streamTitle: EXAMPLE.streamTitle,
        pending: false,
        decisionLabel: StudentErrors.REQUEST_NOT_PENDING.label,
      },
    },
    long: {
      label: 'Длинное имя',
      description:
        'Длинное имя подавшего — проверка лимитов сообщения мессенджера.',
      params: { streamId: STREAM, studentId: REQUEST },
      data: {
        streamTitle: EXAMPLE.streamTitle,
        applicant: {
          ...APPLICANT,
          name: LONG_STUDENT_NAME,
        },
        requestedAt: EXAMPLE.requestedAt,
        pending: true,
      },
    },
  },
});
