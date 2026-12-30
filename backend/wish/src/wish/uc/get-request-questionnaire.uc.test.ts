import { beforeEach, describe, expect, it } from 'bun:test';
import {
  CourseModuleDef,
  GetCoursesIncludingModuleUcDef,
} from '@o-scl/domain/course/contract';
import {
  type CourseAnswersView,
  GetCourseAnswersUcDef,
  QuestionnaireModuleDef,
} from '@o-scl/domain/questionnaire/contract';
import {
  GetStreamUcDef,
  GetStudentUcDef,
  StreamErrors,
  StreamModuleDef,
  type StreamWithRights,
  type StudentView,
} from '@o-scl/domain/stream/contract';
import { streamPolisOf } from '@o-scl/domain/stream/testing';
import { WishModuleDef, type WishState } from '@o-scl/domain/wish';
import { CoreErrors, type Identified, ok, UserCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  type StubCall,
  StubFacade,
  TEST_TRACE,
  testAppContext,
} from 'dmg-core/testing';
import { wishDeps } from '../../wish.fixture';
import { WishRepoFake } from '../wish.repo.fake';
import { GetRequestQuestionnaireUc } from './get-request-questionnaire.uc';

// Ж-2…Ж-5 брифа Ф3: право ментора на анкету подавшего заявку. Контекст Policy —
// запись и её поток (`load`, D-58); отказ — до чтения желаний, курсов и анкет.
// Кандидаты-курсы (статусы, повторы, чужие и модульные желания) — тест
// `WishSelectionDqs.courseIds`; здесь — проводка.

const MENTOR = '1d2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a';
const OTHER_MENTOR = '2e3f4a5b-6c7d-4e8f-9a0b-1c2d3e4f5a6b';
const APPLICANT = '5e3d1c2b-7a6f-4e8d-b9c0-a1f2e3d4c5b6';
const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const STREAM = '5b6c7d8e-9f0a-4b1c-8d3e-4f5a6b7c8d9e';
const OTHER_STREAM = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const MODULE = '6c7d8e9f-0a1b-4c2d-9e4f-5a6b7c8d9e0f';
const COURSE = '7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';
const T0 = Date.UTC(2026, 11, 16, 10);

const ANSWERS: CourseAnswersView = {
  questionnaireId: '00000000-0000-4000-8000-000000000042',
  courseId: COURSE,
  completedAt: T0,
  answers: [{ question: 'Какой у тебя опыт?', choices: ['Новичок'] }],
};

type Category = StudentView['outcome']['category'];

/** Запись студента из `getStudent`: заявка подавшего в поток `STREAM`. */
const studentOf = (
  category: Category = 'requested',
  streamId = STREAM,
): StudentView => ({
  uuid: STUDENT,
  streamId,
  userId: APPLICANT,
  enrolledAt: T0,
  status: category === 'requested' ? 'requested' : 'active',
  currentStepId: '00000000-0000-4000-8000-0000000e0002',
  steps: [],
  createdAt: T0,
  updatedAt: T0,
  version: 1,
  session: {},
  outcome: { category, signs: [] },
  inProgress: category === 'in_progress',
  enrolled: false,
  neverStarted: false,
  passed: false,
});

/** Поток из `getStream`: идёт, ментор — `mentorId`. */
const streamOf = (uuid = STREAM, mentorId = MENTOR): StreamWithRights => ({
  uuid,
  polisId: streamPolisOf(uuid),
  schoolId: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  mentorId,
  moduleId: MODULE,
  title: 'JS Core — Поток 2',
  description: 'Поток',
  startDate: T0,
  status: 'active',
  contentSnapshot: [],
  requiresEnrollmentKey: false,
  idleTermDays: 30,
  canManage: false,
  canActivate: false,
  canComplete: false,
  canReinstate: false,
  canDecideRequests: false,
  canArchive: false,
  canEditDescription: false,
  canEditEnrollment: false,
  isEnrolling: false,
  acceptsEntry: true,
  createdAt: T0,
  updatedAt: T0,
  version: 1,
});

let wishes: WishRepoFake;
let wishReads: string[];
let streams: StubFacade<typeof StreamModuleDef>;
let courses: StubFacade<typeof CourseModuleDef>;
let questionnaires: StubFacade<typeof QuestionnaireModuleDef>;

/** Желание подавшего на курс в статусе. */
const wishOn = (courseId: string, status: WishState['status']) =>
  wishes.seed({
    uuid: crypto.randomUUID(),
    userId: APPLICANT,
    target: { kind: 'course', courseId },
    status,
    createdAt: T0,
    updatedAt: T0,
    version: 0,
  });

beforeEach(() => {
  wishes = new WishRepoFake();
  wishReads = [];
  const findByUser = wishes.findByUser.bind(wishes);
  wishes.findByUser = async (userId) => {
    wishReads.push(userId);
    return findByUser(userId);
  };
  wishOn(COURSE, 'confirmed');
  streams = new StubFacade(StreamModuleDef)
    .answer(GetStudentUcDef, () => ok({ student: studentOf() }))
    .answer(GetStreamUcDef, ({ streamId }) => ok(streamOf(streamId)));
  courses = new StubFacade(CourseModuleDef).answer(
    GetCoursesIncludingModuleUcDef,
    ({ courseIds }) => ok({ courseIds }),
  );
  questionnaires = new StubFacade(QuestionnaireModuleDef).answer(
    GetCourseAnswersUcDef,
    () => ok({ questionnaire: ANSWERS }),
  );
});

const ask = (uuid = MENTOR) => {
  const { app } = testAppContext();
  const facades = new ModuleFacades([streams, courses, questionnaires]);
  return new GetRequestQuestionnaireUc(
    wishDeps({ app, facades, wishes }),
    WishModuleDef,
  ).handle(
    { studentId: STUDENT },
    new UserCaller<Identified>({ uuid }),
    TEST_TRACE,
  );
};

/** Что получил фасад: операция, от чьего имени и с каким входом. */
const received = (facade: { readonly received: readonly StubCall[] }) =>
  facade.received.map(({ def, caller, input }) => ({
    uc: def.name,
    person: caller.person()?.subject()?.uuid,
    input,
  }));

describe('GetRequestQuestionnaireUc — ментор заявки читает анкету', () => {
  it('Ж-2: заявка ждёт, желание на курс модуля — подавший и анкета; вызовы по порядку от ментора', async () => {
    const res = expectOk(await ask());

    expect(res).toStrictEqual({ userId: APPLICANT, questionnaire: ANSWERS });
    expect(received(streams)).toEqual([
      { uc: 'getStudent', person: MENTOR, input: { studentId: STUDENT } },
      { uc: 'getStream', person: MENTOR, input: { streamId: STREAM } },
    ]);
    expect(received(courses)).toEqual([
      {
        uc: 'getCoursesIncludingModule',
        person: MENTOR,
        input: { moduleId: MODULE, courseIds: [COURSE] },
      },
    ]);
    expect(received(questionnaires)).toEqual([
      {
        uc: 'getCourseAnswers',
        person: MENTOR,
        input: { respondentId: APPLICANT, courseIds: [COURSE] },
      },
    ]);
    expect(wishReads).toEqual([APPLICANT]);
  });

  it('Ж-3: анкеты нет у модуля анкет — только подавший', async () => {
    questionnaires.answer(GetCourseAnswersUcDef, () => ok({}));

    expect(expectOk(await ask())).toStrictEqual({ userId: APPLICANT });
  });

  it('Ж-3: желаний на курс нет — курсы и анкеты не зовутся', async () => {
    wishes = new WishRepoFake();

    expect(expectOk(await ask())).toStrictEqual({ userId: APPLICANT });
    expect(courses.received).toEqual([]);
    expect(questionnaires.received).toEqual([]);
  });

  it('Ж-3: курсы не признали модуль — анкеты не зовутся', async () => {
    courses.answer(GetCoursesIncludingModuleUcDef, () => ok({ courseIds: [] }));

    expect(expectOk(await ask())).toStrictEqual({ userId: APPLICANT });
    expect(questionnaires.received).toEqual([]);
  });
});

describe('GetRequestQuestionnaireUc — отказ до чтения ответов (Ж-4)', () => {
  it.each([
    [
      'ментор другого потока: поток — из записи',
      () => {
        streams.answer(GetStudentUcDef, () =>
          ok({ student: studentOf('requested', OTHER_STREAM) }),
        );
        streams.answer(GetStreamUcDef, ({ streamId }) =>
          ok(streamOf(streamId, OTHER_MENTOR)),
        );
      },
      MENTOR,
    ],
    ['подавший сам', () => {}, APPLICANT],
    [
      'заявка принята',
      () =>
        streams.answer(GetStudentUcDef, () =>
          ok({ student: studentOf('in_progress') }),
        ),
      MENTOR,
    ],
    [
      'заявка отклонена',
      () =>
        streams.answer(GetStudentUcDef, () =>
          ok({ student: studentOf('declined') }),
        ),
      MENTOR,
    ],
    ['записи нет', () => streams.answer(GetStudentUcDef, () => ok({})), MENTOR],
    [
      'потока нет',
      () =>
        streams.answer(GetStreamUcDef, ({ streamId }) =>
          StreamErrors.NOT_FOUND.err({ streamId }),
        ),
      MENTOR,
    ],
  ])(
    '%s — ACCESS_DENIED, курсы, анкеты и желания не читаются',
    async (_, arrange, uuid) => {
      arrange();

      expectErr(await ask(uuid), 'ACCESS_DENIED');
      expect(courses.received).toEqual([]);
      expect(questionnaires.received).toEqual([]);
      expect(wishReads).toEqual([]);
    },
  );
});

describe('GetRequestQuestionnaireUc — прочий отказ вызова как есть (Ж-5)', () => {
  it.each([
    [
      'getStudent',
      () =>
        streams.answer(GetStudentUcDef, () => CoreErrors.SERVER_INTERNAL.err()),
    ],
    [
      'getStream',
      () =>
        streams.answer(GetStreamUcDef, () => CoreErrors.SERVER_INTERNAL.err()),
    ],
    [
      'getCoursesIncludingModule',
      () =>
        courses.answer(GetCoursesIncludingModuleUcDef, () =>
          CoreErrors.SERVER_INTERNAL.err(),
        ),
    ],
    [
      'getCourseAnswers',
      () =>
        questionnaires.answer(GetCourseAnswersUcDef, () =>
          CoreErrors.SERVER_INTERNAL.err(),
        ),
    ],
  ])('отказ %s — SERVER_INTERNAL', async (_, arrange) => {
    arrange();

    expectErr(await ask(), 'SERVER_INTERNAL');
  });
});
