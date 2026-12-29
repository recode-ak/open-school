import {
  CourseModuleDef,
  GetModuleSnapshotUcDef,
  GetModuleTitleUcDef,
} from '@o-scl/domain/course/contract';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import { TaskTurnsFake } from '@o-scl/domain/projects/testing';
import { StreamAr, type StreamState } from '@o-scl/domain/stream';
import type { StudentState } from '@o-scl/domain/stream/testing';
import { LocalZone } from '@o-scl/kernel';
import { GuestCaller, ok, SystemCaller, UserCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { StubFacade, TEST_TRACE, testAppContext } from 'dmg-core/testing';
import { EnrollmentAttemptRepoFake } from '../../enrollment-attempt/enrollment-attempt.repo.fake';
import { GroupParticipantRepoFake } from '../../group-participant/group-participant.repo.fake';
import { GroupReviewRepoFake } from '../../group-review/group-review.repo.fake';
import { GroupSetupRepoFake } from '../../group-setup/group-setup.repo.fake';
import { GroupSetupSlot } from '../../group-setup/group-setup.slot';
import { PeopleStub } from '../../polis/people-stub.fixture';
import { PolisStub } from '../../polis/polis-stub.fixture';
import type { StreamUser } from '../../stream.module';
import { StreamNumeratorRepoFake } from '../../stream-numerator/stream-numerator.repo.fake';
import { StudentRepoFake } from '../../student/student.repo.fake';
import { StudentReportRepoFake } from '../../student-report/student-report.repo.fake';
import { StudyDayRepoFake } from '../../study-day/study-day.repo.fake';
import { StreamTopicsSlot } from '../../topics/stream-topics.slot';
import { StreamRepoFake } from '../stream.repo.fake';

/** Общие данные тестов UC потока (фейки репозиториев, фасад курсов). */
export const STREAM = '0b6f2c1e-8a4d-4f3b-9c2e-1d5a7b9e3f10';
export const SCHOOL = 'a0000000-0000-4000-8000-000000000001';
export const MENTOR_ID = '66666666-6666-4666-8666-666666666666';
export const OTHER_ID = '77777777-7777-4777-8777-777777777778';
export const MODULE = '3f2e1d0c-9b8a-4765-8432-10fedcba9876';
export const STEP_1 = '33333333-3333-4333-8333-333333333333';
export const STEP_2 = '44444444-4444-4444-8444-444444444444';
export const REQ = TEST_TRACE;
export const T0 = Date.UTC(2026, 5, 1, 10);
export const START = Date.UTC(2026, 5, 1, 12);
/** Зона школы тестов: Asia/Oral, UTC+5 круглый год — полночь местного = 19:00 UTC накануне. */
export const SCHOOL_ZONE = LocalZone.of('Asia/Oral');
/** Старт в далёком будущем — 19:00 местного 01.01.2099: от часов тест не зависит. */
export const FUTURE_START = Date.UTC(2099, 0, 1, 14);
/** Срок жизни темы завершённого потока в стенде UC, дней (`StreamDeps.topicLifetimeDays`). */
export const TOPIC_LIFETIME_DAYS = 7;
/** Срок пересмотра выпускников в стенде UC, месяцев (`StreamDeps.alumniReviewMonths`). */
export const ALUMNI_REVIEW_MONTHS = 6;
/** Последний номер потока «до системы» (`StreamDeps.streamNumberBase`): первый новый поток — 10. */
export const STREAM_NUMBER_BASE = 9;
/** Полис школы в polis. */
export const SCHOOL_POLIS = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
export const ORGANIZER_ID = '88888888-8888-4888-8888-888888888888';

export const contentSnapshot = [
  {
    projectId: '11111111-1111-4111-8111-111111111111',
    projectTitle: 'Введение',
    lessons: [
      {
        lessonId: '22222222-2222-4222-8222-222222222222',
        lessonTitle: 'Урок 1',
        stepIds: [STEP_1, STEP_2],
      },
    ],
  },
];

/** Ментор потока, он же в списке менторов школы. */
export const mentor = new UserCaller(
  openSchoolSubject({ uuid: MENTOR_ID, school: ['MENTOR'] }),
);
/** Посторонний пользователь (не ментор этого потока и не в списке школы). */
export const otherMentor = new UserCaller(
  openSchoolSubject({ uuid: OTHER_ID }),
);
/** Организатор школы по списку сборки: не ментор этого потока и не модератор. */
export const organizer = new UserCaller(
  openSchoolSubject({ uuid: ORGANIZER_ID, school: ['ORGANIZER'] }),
);
export const moderator = new UserCaller(
  openSchoolSubject({ uuid: OTHER_ID, moderator: true }),
);
export const student = new UserCaller(openSchoolSubject({ uuid: OTHER_ID }));
export const guestRole = new UserCaller(openSchoolSubject({ uuid: OTHER_ID }));
export const anonymous = new GuestCaller();
export const system = new SystemCaller<StreamUser>({
  kind: 'useCase',
  module: 'probe',
  name: 'probe',
});

export const state = (
  status: StreamState['status'],
  extra: Partial<StreamState> = {},
): StreamState => ({
  uuid: STREAM,
  schoolId: SCHOOL,
  title: 'Поток JS-1',
  description: 'Основной поток курса JavaScript',
  mentorId: MENTOR_ID,
  moduleId: MODULE,
  startDate: START,
  status,
  contentSnapshot,
  createdAt: T0,
  updatedAt: T0,
  version: 0,
  ...extra,
});

/** `findByStream` репозитория отдаёт посеянных студентов `ids` (по порядку). */
export function serveByStream(repo: StudentRepoFake, ...ids: string[]) {
  repo.findByStream = async () => ids.map((id) => repo.restoredOrThrow(id));
}

/** Что последним спросили у репозитория при выборках (ответ задаёт тест). */
export type Answered = { filter?: unknown };

/**
 * Стенд UC: часы, шина, фейки, фасад курсов (ответ — `contentSnapshot`) и
 * заглушка polis: ментор — организатор, любое действие принято.
 */
export function makeEnv(moduleSnapshot = contentSnapshot) {
  const ctx = testAppContext({ at: T0 });
  const streams = new StreamRepoFake();
  const students = new StudentRepoFake();
  const numerators = new StreamNumeratorRepoFake();
  students.findByStream = async () => [];
  const course = new StubFacade(CourseModuleDef)
    .answer(GetModuleSnapshotUcDef, () => ok(moduleSnapshot))
    .answer(GetModuleTitleUcDef, () => ok({ title: 'JS' }));
  const polis = new PolisStub();
  const people = new PeopleStub();
  polis.organizers = [MENTOR_ID];
  const deps = {
    app: ctx.app,
    facades: new ModuleFacades([
      course,
      polis.facade,
      polis.projects,
      people.facade,
    ]),
    polis: { id: SCHOOL_POLIS, namePrefix: 'u7-school' },
    streams,
    students,
    attempts: new EnrollmentAttemptRepoFake(),
    participants: new GroupParticipantRepoFake(),
    groupReviews: new GroupReviewRepoFake(),
    streamNumerators: numerators,
    studyDays: new StudyDayRepoFake(),
    studentReports: new StudentReportRepoFake(),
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
    taskTurns: new TaskTurnsFake(),
  };
  const asked: Answered = {};
  /** Выборки репозитория отвечают потоками из `states`. */
  const answerWith = (...states: StreamState[]) => {
    streams.findAll = async (filter?: unknown) => {
      asked.filter = filter;
      return states.map((s) => StreamAr.restore(s));
    };
  };
  return {
    ctx,
    streams,
    students,
    numerators,
    course,
    polis,
    people,
    deps,
    asked,
    answerWith,
  };
}

/** Шаги и студенты тестов обновления контента (F-80): шаг — uuid по имени. */
const stepUuid = (n: number) =>
  `5ec00000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const [SA, SB, SC, SN] = [1, 2, 3, 4].map(stepUuid) as [
  string,
  string,
  string,
  string,
];
export const STUDENT_1 = '00000000-0000-4000-8000-000000000001';
export const STUDENT_2 = '00000000-0000-4000-8000-000000000002';

/** Снимок из одного проекта и урока с шагами `stepIds` по порядку. */
export const snap = (...stepIds: string[]) => [
  {
    projectId: '11111111-1111-4111-8111-111111111111',
    projectTitle: 'Введение',
    lessons: [
      {
        lessonId: '22222222-2222-4222-8222-222222222222',
        lessonTitle: 'Урок 1',
        stepIds,
      },
    ],
  },
];

/** Идущий студент потока: пройденные шаги `done`, текущий — `current` (выдан). */
export const walking = (
  uuid: string,
  current: string,
  done: string[],
): StudentState => ({
  uuid,
  streamId: STREAM,
  userId: `00000000-0000-4000-8000-1${uuid.slice(-11)}`,
  enrolledAt: T0,
  status: 'active',
  currentStepId: current,
  steps: [
    ...done.map((stepId) => ({
      stepId,
      status: 'completed' as const,
      issuedAt: T0,
      completedAt: T0,
    })),
    { stepId: current, status: 'issued' as const, issuedAt: T0 },
  ],
  createdAt: T0,
  updatedAt: T0,
  version: 0,
});
