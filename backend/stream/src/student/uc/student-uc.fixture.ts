import {
  CourseModuleDef,
  GetModulePrerequisiteUcDef,
  GetModuleSnapshotUcDef,
  type ModulePrerequisite,
} from '@o-scl/domain/course/contract';
import type {
  StreamState,
  StudentAr,
  StudentState,
} from '@o-scl/domain/stream';
import { closedSession, openSession } from '@o-scl/domain/stream/testing';
import { userSubject } from '@o-scl/domain/user/testing';
import { ok, type Result, UserCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { StubFacade, testAppContext } from 'dmg-core/testing';
import { EnrollmentAttemptRepoFake } from '../../enrollment-attempt/enrollment-attempt.repo.fake';
import { GroupParticipantRepoFake } from '../../group-participant/group-participant.repo.fake';
import { GroupReviewRepoFake } from '../../group-review/group-review.repo.fake';
import { GroupSetupRepoFake } from '../../group-setup/group-setup.repo.fake';
import { GroupSetupSlot } from '../../group-setup/group-setup.slot';
import { StreamRepoFake } from '../../stream/stream.repo.fake';
import {
  ALUMNI_REVIEW_MONTHS,
  contentSnapshot,
  OTHER_ID,
  SCHOOL,
  SCHOOL_ZONE,
  STEP_1,
  STREAM,
  STREAM_NUMBER_BASE,
  state as streamState,
  T0,
  TOPIC_LIFETIME_DAYS,
} from '../../stream/uc/stream-uc.fixture';
import { StreamNumeratorRepoFake } from '../../stream-numerator/stream-numerator.repo.fake';
import { StreamTopicsSlot } from '../../topics/stream-topics.slot';
import { StudentRepoFake } from '../student.repo.fake';

export {
  ALUMNI_REVIEW_MONTHS,
  admin,
  anonymous,
  contentSnapshot,
  guestRole,
  MENTOR_ID,
  MODULE,
  mentor,
  OTHER_ID,
  otherMentor,
  REQ,
  SCHOOL,
  STEP_1,
  STEP_2,
  STREAM,
  system,
  T0,
} from '../../stream/uc/stream-uc.fixture';

/** Общие данные тестов UC студента (фейки репозиториев, фасад курсов). */
export const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const USER = '5e3d1c2b-7a6f-4e8d-b9c0-a1f2e3d4c5b6';
export const OTHER_STREAM = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const PREV_MODULE = '12345678-1234-4234-8234-123456789012';
export const DAY = 24 * 60 * 60 * 1000;
export const MINUTE = 60_000;

/** Владелец записи студента и посторонний пользователь. */
export const owner = new UserCaller(
  userSubject({ uuid: USER, roles: ['GUEST'] }),
);
export const stranger = new UserCaller(
  userSubject({
    uuid: OTHER_ID,
    roles: ['GUEST'],
  }),
);

/** Вердикт курса (D-65) — ответ заглушки `getModulePrerequisite`. */
type Prerequisite = Result<ModulePrerequisite, never>;

export const studentState = (
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
): StudentState => ({
  uuid: STUDENT,
  streamId: STREAM,
  userId: USER,
  enrolledAt: T0,
  status,
  currentStepId: STEP_1,
  steps: [],
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...extra,
});

export const issued = (stepId: string, at = T0) => ({
  stepId,
  status: 'issued' as const,
  issuedAt: at,
});
export const done = (stepId: string, issuedAt = T0, at = T0) => ({
  stepId,
  status: 'completed' as const,
  issuedAt,
  completedAt: at,
});
export const withStep = (extra: Partial<StudentState> = {}) =>
  studentState('active', { steps: [issued(STEP_1)], ...extra });

export { closedSession, openSession };
/** Учащийся с выданным шагом и открытым занятием, начатым в `T0`. */
export const inSession = (extra: Partial<StudentState> = {}) =>
  withStep({ studySessions: [openSession(T0)], ...extra });

/**
 * Стенд UC студента: часы на `T0`, фейки репозиториев потоков и студентов,
 * фасад `course` (снимок — по умолчанию). Заглушка допуска отвечает по входу,
 * как курс: `passedModuleIds` содержит `PREV_MODULE` — `admitted`, иначе —
 * вердикт `env.prerequisite` (по умолчанию `admitted`). Так сбор
 * `passedModuleIds` из записей студента проверяется, а не подменяется полем.
 * Выборки студентов отвечают по текущей базе фейка. Попытки кодового слова —
 * фейк `env.attempts` (`seed` кладёт запись пары заранее, `saved` — что записал
 * UC); записи — `enrollment-attempt/attempts-uc.fixture.ts`. Участники
 * группы студентов — фейк `env.participants` (он же в `deps`).
 */
export function makeEnv(at = T0) {
  const ctx = testAppContext({ at });
  const streams = new StreamRepoFake();
  const students = new StudentRepoFake();
  const stand = {
    prerequisite: ok({ admitted: true }) as Prerequisite,
  };
  const course = new StubFacade(CourseModuleDef)
    .answer(GetModulePrerequisiteUcDef, ({ passedModuleIds }) =>
      passedModuleIds.includes(PREV_MODULE)
        ? (ok({ admitted: true }) as Prerequisite)
        : stand.prerequisite,
    )
    .answer(GetModuleSnapshotUcDef, () => ok(contentSnapshot));
  const attempts = new EnrollmentAttemptRepoFake();
  const participants = new GroupParticipantRepoFake();
  const groupReviews = new GroupReviewRepoFake();
  const deps = {
    app: ctx.app,
    facades: new ModuleFacades([course]),
    streams,
    students,
    attempts,
    participants,
    groupReviews,
    streamNumerators: new StreamNumeratorRepoFake(),
    schoolId: SCHOOL,
    school: {
      organizerIds: () => [],
      rolesOf: () => [],
      groupInviteUrl: () => undefined,
    },
    schoolZone: SCHOOL_ZONE,
    topicLifetimeDays: TOPIC_LIFETIME_DAYS,
    alumniReviewMonths: ALUMNI_REVIEW_MONTHS,
    streamNumberBase: STREAM_NUMBER_BASE,
    topics: new StreamTopicsSlot(),
    groupSetups: new GroupSetupRepoFake(),
    groupSetup: new GroupSetupSlot(),
  };

  const known = new Set<string>();
  const rows = (): StudentAr[] => {
    for (const saved of students.saved) known.add(saved.uuid);
    return [...known]
      .map((id) => students.restored(id))
      .filter((s): s is StudentAr => s !== undefined);
  };

  /** Кладёт студентов в базу фейка и подключает выборки к ней. */
  const seedStudents = (...states: StudentState[]) => {
    students.seed(...states);
    for (const s of states) known.add(s.uuid);
    students.findByStream = async (id: string) =>
      rows().filter((s) => s.belongsToStream(id));
    students.findByUser = async (id: string) =>
      rows().filter((s) => s.isOwnedBy(id));
    students.findStudying = async () => rows().filter((s) => s.isInProgress());
    students.findWithOpenSession = async () =>
      rows().filter((s) => s.hasOpenSession());
    students.findGraduates = async () => rows().filter((s) => s.isGraduate());
    students.findReturnRequested = async () =>
      rows().filter((s) => s.hasPendingReturn());
  };
  const seedStreams = (...states: StreamState[]) => streams.seed(...states);
  return Object.assign(stand, {
    ctx,
    streams,
    students,
    attempts,
    participants,
    groupReviews,
    course,
    deps,
    seedStudents,
    seedStreams,
    rows,
  });
}

export const streamOf = (
  status: StreamState['status'],
  extra: Partial<StreamState> = {},
) => streamState(status, extra);

/** Состояние потока другого модуля курса (для проверки допуска). */
export const prevStream = () =>
  streamState('completed', { uuid: OTHER_STREAM, moduleId: PREV_MODULE });
