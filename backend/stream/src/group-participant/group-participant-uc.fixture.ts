import type { SchoolRole } from '@o-scl/domain/member/contract';
import type { GroupParticipantState } from '@o-scl/domain/stream';
import {
  type makeEnv,
  SCHOOL,
  STREAM,
  studentState,
  T0,
  USER,
} from '../student/uc/student-uc.fixture';
import { GroupParticipantId } from './group-participant-id';

export { organizer } from '../stream/uc/stream-uc.fixture';
export {
  guestRole,
  makeEnv,
  mentor,
  moderator,
  REQ,
  STREAM,
  system,
  T0,
  USER,
} from '../student/uc/student-uc.fixture';

/**
 * Данные тестов UC участника группы студентов: участник пользователя
 * `USER`, второй и третий участник, записи студентов и школа стенда.
 */
export const OTHER_USER = '99999999-9999-4999-8999-999999999999';
export const THIRD_USER = '12121212-1212-4212-8212-121212121212';
export const PARTICIPANT = GroupParticipantId.of(SCHOOL, USER);
export const OTHER_PARTICIPANT = GroupParticipantId.of(SCHOOL, OTHER_USER);
export const THIRD_PARTICIPANT = GroupParticipantId.of(SCHOOL, THIRD_USER);

type Env = ReturnType<typeof makeEnv>;

/** Участник `USER` без заявки и входа в обход; `extra` — заявка, вход, другой человек. */
export const participantState = (
  extra: Partial<GroupParticipantState> = {},
): GroupParticipantState => ({
  uuid: PARTICIPANT,
  userId: USER,
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...extra,
});

export const PENDING = { status: 'pending', requestedAt: T0 } as const;
export const DECLINED = {
  status: 'declined',
  requestedAt: T0,
  decidedAt: T0,
} as const;
export const approvedBy = (by: 'basis' | 'organizer') =>
  ({ status: 'approved', by, requestedAt: T0, decidedAt: T0 }) as const;
export const LISTED = { since: T0 } as const;
export const EXCLUDED = { since: T0, excludedAt: T0 } as const;
export const KEPT = { since: T0, keptAt: T0 } as const;

/** Живая запись студента `USER` в потоке `STREAM` — основание `studying`. */
export const studying = () => studentState('active', { streamId: STREAM });

/** Ссылка школы на группу студентов, которую отдаёт порт стенда. */
export const GROUP_INVITE = 'https://t.me/+studentInvite';

/**
 * Зависимости стенда с портом школы: роли — по `rolesOf`, организаторы —
 * `organizerIds`, ссылка в группу — `groupInviteUrl`; по умолчанию у школы нет
 * ни ролей, ни организаторов, ни ссылки.
 */
export const withSchool = (
  env: Env,
  school: {
    readonly organizerIds?: () => readonly string[];
    readonly rolesOf?: (userId: string) => readonly SchoolRole[];
    readonly groupInviteUrl?: () => string | undefined;
  } = {},
) => ({
  ...env.deps,
  school: {
    organizerIds: school.organizerIds ?? (() => []),
    rolesOf: school.rolesOf ?? (() => []),
    groupInviteUrl: school.groupInviteUrl ?? (() => undefined),
  },
});

/** Опубликованные события стенда: имя и payload, по порядку. */
export const eventsOf = (env: Env) =>
  env.ctx.published.map((event) => [event.name, event.payload]);
