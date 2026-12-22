import {
  DeclineReturnRequestUcDef,
  GetStreamUcDef,
  GetStudentProgressUcDef,
  ListEnrollmentRequestsUcDef,
  ReinstateStudentUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import {
  GetTelegramNicksUcDef,
  GetUsersByIdsUcDef,
} from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { PersonVo } from '../../profile/shared/person-data';
import { ProfileScreenDef } from '../../profile/view-profile/profile.screen';
import { EnrollmentRequestsScreenDef } from '../decide-enrollment-request/enrollment-requests.screen';
import {
  RETURN_APPROVE_CONFIRM,
  RETURN_DECISION_HINTS,
  RETURN_REQUEST_EXAMPLE,
  ReturnLeftHow,
  ReturnProgressVo,
} from '../shared/return-request-data';

const EXAMPLE = RETURN_REQUEST_EXAMPLE;
const PARAMS = { streamId: EXAMPLE.streamId, studentId: EXAMPLE.studentId };

/** Попросившийся в примерах: имя задано, ник есть. */
const PERSON = {
  uuid: EXAMPLE.userId,
  name: EXAMPLE.name,
  nick: EXAMPLE.nick,
  nameSource: 'given',
} as const;

/** Ждущая просьба примеров без прогресса: ушёл, ждёт 2 дня. */
const WAITING = {
  streamTitle: EXAMPLE.streamTitle,
  person: PERSON,
  left: { how: 'lapsed', at: EXAMPLE.leftAt },
  waiting: { days: 2, since: EXAMPLE.requestedAt },
  pending: true,
} as const;

/** Ждущая просьба примеров: ушёл, прогресс 7 из 20, ждёт 2 дня. */
const PENDING = { ...WAITING, progress: { completed: 7, total: 20 } } as const;

/**
 * Просьба ушедшего вернуться — из «📨 Заявки» карточки потока: те же
 * сведения и решения, что у дела «Моих задач» (spec SC-5 п. 5). Просьба — из
 * `ListEnrollmentRequestsUcDef` (нет в списке — решена; там же день ухода и
 * прошлый отказ — чтение ментора), имя — `GetUsersByIdsUcDef`, ник —
 * `GetTelegramNicksUcDef`, как ушёл и прогресс — `GetStudentProgressUcDef`. Не-ментору экран закрыт отказом
 * чтения. Параметры адреса недоверены.
 */
export const ReturnRequestScreenDef = ScreenDef.define({
  name: 'returnRequest',
  label: '↩️ Просьба вернуться',
  description:
    'Просьба ушедшего вернуться в идущий поток: кто, как и когда ушёл, прошлый отказ, прогресс, сколько ждёт; «Принять» с подтверждением, «Отклонить» с обязательной причиной и «Профиль»; решённая просьба показывает итог. Отказ чтения ника — экран как без ника.',
  hint: 'Реши, вернуть ли человека в поток',
  params: v.strictObject({
    streamId: F.uuid('потока'),
    studentId: F.uuid('записи ушедшего'),
  }),
  reads: [
    GetStreamUcDef,
    ListEnrollmentRequestsUcDef,
    GetUsersByIdsUcDef,
    GetTelegramNicksUcDef,
    GetStudentProgressUcDef,
  ],
  data: v.object({
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    person: v.pipe(
      v.optional(PersonVo),
      v.description(
        'Попросившийся; профиль не найден или просьба решена — нет',
      ),
    ),
    left: v.optional(
      v.pipe(
        v.object({ how: ReturnLeftHow, at: F.timestamp('ухода из потока') }),
        v.description('Как и когда ушёл; просьба решена — нет'),
      ),
    ),
    lastDecline: v.optional(
      v.pipe(
        v.object({
          at: F.timestamp('прошлого отказа'),
          reason: v.pipe(v.string(), v.description('Причина прошлого отказа')),
        }),
        v.description('Прошлый отказ по просьбе (О-2); не было — нет'),
      ),
    ),
    progress: v.optional(ReturnProgressVo),
    waiting: v.optional(
      v.pipe(
        v.object({
          days: F.int('Полных дней ожидания по зоне места'),
          since: F.timestamp('подачи просьбы'),
        }),
        v.description('Сколько ждёт просьба; решена — нет'),
      ),
    ),
    pending: v.pipe(
      v.boolean(),
      v.description('Просьба ждёт решения; решена или адрес чужой — нет'),
    ),
  }),
  actions: {
    approve: {
      label: '✅ Принять',
      description:
        'Возвращает человека в поток (`reinstateStudent`): продолжит с того же шага, ему уходит сообщение; после решения — список заявок.',
      hint: RETURN_DECISION_HINTS.approve,
      uc: ReinstateStudentUcDef,
      to: (): readonly AnyScreenDef[] => [EnrollmentRequestsScreenDef],
      confirm: RETURN_APPROVE_CONFIRM,
    },
    decline: {
      label: '❌ Отклонить',
      description:
        'Отклоняет просьбу с причиной, которую увидит человек; попроситься снова он может. Подтверждение — ввод причины. После решения — список заявок.',
      hint: RETURN_DECISION_HINTS.decline,
      uc: DeclineReturnRequestUcDef,
      fields: ['reason'],
      to: (): readonly AnyScreenDef[] => [EnrollmentRequestsScreenDef],
    },
    profile: {
      label: '👤 Профиль',
      description:
        'Профиль попросившегося: имя, достижения, связь с ним; видна, пока просьба ждёт и профиль прочитан.',
      hint: 'Посмотреть профиль',
      to: (): readonly AnyScreenDef[] => [ProfileScreenDef],
    },
  },
  primary: 'approve',
  catches: [
    StudentErrors.NOT_FOUND,
    StudentErrors.NOT_ABANDONED,
    StudentErrors.RETURN_NOT_PENDING,
    StudentErrors.RETURN_CLOSED,
  ],
  examples: {
    pending: {
      label: 'Перестал учиться',
      description:
        'Записано «перестал учиться»: строка ухода, прогресс, кто, ник, сколько ждёт; «Принять», «Отклонить», «Профиль».',
      params: PARAMS,
      data: PENDING,
    },
    again: {
      label: 'После прошлого отказа',
      description:
        'Ушёл сам, прошлую просьбу ментор отклонил: строка прошлого отказа с датой и причиной (О-2).',
      params: PARAMS,
      data: {
        ...PENDING,
        left: { how: 'self', at: EXAMPLE.leftAt },
        lastDecline: { at: EXAMPLE.declinedAt, reason: EXAMPLE.reason },
      },
    },
    bare: {
      label: 'Без ника и прогресса',
      description:
        'Старая запись «снят ментором» — нейтральная строка ухода; ника нет, прогресс не прочитан — строк нет.',
      params: PARAMS,
      data: {
        ...WAITING,
        person: {
          uuid: PERSON.uuid,
          name: PERSON.name,
          nameSource: 'given',
        },
        left: { how: 'other', at: EXAMPLE.leftAt },
      },
    },
    decided: {
      label: 'Уже рассмотрена',
      description:
        'Просьбу уже решили или адрес чужой: строка итога, действий нет.',
      params: PARAMS,
      data: { streamTitle: EXAMPLE.streamTitle, pending: false },
    },
  },
});
