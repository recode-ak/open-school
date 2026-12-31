import { beforeEach, describe, expect, it, spyOn } from 'bun:test';
import {
  CourseModuleDef,
  GetCoursesIncludingModuleUcDef,
} from '@o-scl/domain/course/contract';
import { openSchoolSubject } from '@o-scl/domain/member/testing';
import {
  ListPersonAnswersUcDef,
  QuestionnairesModuleDef,
} from '@o-scl/domain/questionnaires/contract';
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
import { CoreErrors, type OutputOf, ok, UserCaller } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import {
  expectErr,
  expectOk,
  type StubCall,
  StubFacade,
  TEST_TRACE,
  testAppContext,
  testUuid,
} from 'dmg-core/testing';
import { SCHOOL, wishDeps } from '../../wish.fixture';
import { WishRepoFake } from '../wish.repo.fake';
import { GetRequestQuestionnaireUc } from './get-request-questionnaire.uc';

// Анкета подавшего заявку: читают организатор школы и сам подавший, а ментор
// потока — пока заявка ждёт; курс — из желаний подавшего.
// Кандидаты-курсы (статусы, повторы, чужие и модульные желания) — тест
// `WishSelectionDqs.courseIds`, ответы подписями — `CourseAnswersDqs`; здесь —
// проводка.

const MENTOR = '1d2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a';
const ORGANIZER = '2e3f4a5b-6c7d-4e8f-9a0b-1c2d3e4f5a6b';
const APPLICANT = '5e3d1c2b-7a6f-4e8d-b9c0-a1f2e3d4c5b6';
const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const STREAM = '5b6c7d8e-9f0a-4b1c-8d3e-4f5a6b7c8d9e';
const MODULE = '6c7d8e9f-0a1b-4c2d-9e4f-5a6b7c8d9e0f';
const COURSE = '7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';
const T0 = Date.UTC(2026, 11, 16, 10);

type Spoken = OutputOf<typeof ListPersonAnswersUcDef>['items'][number];

/** Сказанное подавшим в закрытом круге. */
const spoken = (about: Partial<Spoken> = {}): Spoken => ({
  ...{ roundId: testUuid('round'), askedId: testUuid('asked') },
  ...{ polisId: SCHOOL, refs: {}, personId: APPLICANT, self: true },
  occasion: { kind: 'course-wish', key: COURSE, label: 'Анкета курса' },
  author: { personId: APPLICANT },
  said: [
    { part: 'answers', question: 'exp', text: 'Опыт?', words: 'Никакого' },
  ],
  ...{ finishedAt: T0, asked: 1, answered: 1, closedAt: T0 },
  ...about,
});

const ANSWERS = {
  ...{ questionnaireId: testUuid('asked'), courseId: COURSE, completedAt: T0 },
  answers: [{ question: 'Опыт?', choices: [], text: 'Никакого' }],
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
let streams: StubFacade<typeof StreamModuleDef>;
let courses: StubFacade<typeof CourseModuleDef>;
let questionnaires: StubFacade<typeof QuestionnairesModuleDef>;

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
  wishOn(COURSE, 'confirmed');
  streams = new StubFacade(StreamModuleDef)
    .answer(GetStudentUcDef, () => ok({ student: studentOf() }))
    .answer(GetStreamUcDef, ({ streamId }) => ok(streamOf(streamId)));
  courses = new StubFacade(CourseModuleDef).answer(
    GetCoursesIncludingModuleUcDef,
    ({ courseIds }) => ok({ courseIds }),
  );
  questionnaires = new StubFacade(QuestionnairesModuleDef).answer(
    ListPersonAnswersUcDef,
    () => ok({ items: [spoken()], total: 1 }),
  );
});

const mentor = openSchoolSubject({ uuid: MENTOR, school: ['MENTOR'] });
const organizer = openSchoolSubject({ uuid: ORGANIZER, school: ['ORGANIZER'] });
const applicant = openSchoolSubject({ uuid: APPLICANT });

const ask = (subject = mentor) => {
  const { app } = testAppContext();
  const facades = new ModuleFacades([streams, courses, questionnaires]);
  return new GetRequestQuestionnaireUc(
    wishDeps({ app, facades, wishes }),
    WishModuleDef,
  ).handle({ studentId: STUDENT }, new UserCaller(subject), TEST_TRACE);
};

/** Что получил фасад: операция, от чьего имени и с каким входом. */
const received = (facade: { readonly received: readonly StubCall[] }) =>
  facade.received.map(({ def, caller, input }) => ({
    uc: def.name,
    person: caller.person()?.subject()?.uuid,
    input,
  }));

describe('GetRequestQuestionnaireUc', () => {
  it('желание на курс модуля — подавший и его анкета; вызовы по порядку', async () => {
    expect(expectOk(await ask())).toStrictEqual({
      ...{ userId: APPLICANT, questionnaire: ANSWERS },
    });
    expect(received(streams)).toEqual([
      { uc: 'getStudent', person: MENTOR, input: { studentId: STUDENT } },
      { uc: 'getStream', person: MENTOR, input: { streamId: STREAM } },
    ]);
    expect(received(courses)).toEqual([
      {
        ...{ uc: 'getCoursesIncludingModule', person: MENTOR },
        input: { moduleId: MODULE, courseIds: [COURSE] },
      },
    ]);
    expect(received(questionnaires)).toMatchObject([
      {
        ...{ uc: 'listPersonAnswers', person: MENTOR },
        input: { personIds: [APPLICANT], polisIds: [SCHOOL] },
      },
    ]);
  });

  it.each([
    ['организатор школы', organizer, 'requested'],
    ['организатор школы', organizer, 'in_progress'],
    ['организатор школы', organizer, 'declined'],
    ['сам подавший', applicant, 'requested'],
    ['сам подавший', applicant, 'in_progress'],
    ['сам подавший', applicant, 'declined'],
  ] as const)(
    '%s читает при любой судьбе заявки: %#',
    async (_, subject, category) => {
      streams.answer(GetStudentUcDef, () =>
        ok({ student: studentOf(category) }),
      );

      expect(expectOk(await ask(subject)).questionnaire).toEqual(ANSWERS);
    },
  );

  /** Отказ раньше, чем прочитаны желания, курсы и ответы. */
  const expectDenied = async (subject = mentor) => {
    const findByUser = spyOn(wishes, 'findByUser');
    expectErr(await ask(subject), 'ACCESS_DENIED');
    expect(findByUser).not.toHaveBeenCalled();
    expect(courses.received).toEqual([]);
    expect(questionnaires.received).toEqual([]);
  };

  it.each([
    [
      'другой ментор школы',
      openSchoolSubject({ uuid: testUuid('mentor'), school: ['MENTOR'] }),
    ],
    ['другой подавший', openSchoolSubject({ uuid: testUuid('other') })],
    [
      'модератор',
      openSchoolSubject({ uuid: testUuid('moderator'), moderator: true }),
    ],
  ])('%s — отказ до чтения', async (_, subject) => {
    await expectDenied(subject);
  });

  it.each(['in_progress', 'declined'] as const)(
    'ментор потока, заявку решили (%s) — отказ до чтения',
    async (category) => {
      streams.answer(GetStudentUcDef, () =>
        ok({ student: studentOf(category) }),
      );

      await expectDenied();
    },
  );

  it.each([
    ['записи', () => streams.answer(GetStudentUcDef, () => ok({}))],
    [
      'потока',
      () =>
        streams.answer(GetStreamUcDef, ({ streamId }) =>
          StreamErrors.NOT_FOUND.err({ streamId }),
        ),
    ],
  ])(
    '%s нет — ментору тот же отказ, организатору «не найдено»',
    async (_, arrange) => {
      arrange();

      await expectDenied();
      expectErr(await ask(organizer), 'STUDENT_NOT_FOUND');
    },
  );

  it('на странице не нашлось — следующая по `next`; нашлась — дальше не листает', async () => {
    const review = spoken({
      occasion: { kind: 'study-ended', key: COURSE, label: 'Учёба' },
    });
    questionnaires.answer(ListPersonAnswersUcDef, ({ offset }) =>
      ok(
        offset === 7
          ? { items: [spoken()], total: 9, next: 8 }
          : { items: [review], total: 9, next: 7 },
      ),
    );

    expect(expectOk(await ask()).questionnaire).toEqual(ANSWERS);
    expect(questionnaires.received).toHaveLength(2);
  });

  it('анкеты нет — только подавший', async () => {
    questionnaires.answer(ListPersonAnswersUcDef, () =>
      ok({ items: [], total: 0 }),
    );

    expect(expectOk(await ask())).toStrictEqual({ userId: APPLICANT });
  });

  it('желаний на курс нет — курсы и polis не зовутся', async () => {
    wishes = new WishRepoFake();

    expect(expectOk(await ask())).toStrictEqual({ userId: APPLICANT });
    expect(courses.received).toEqual([]);
    expect(questionnaires.received).toEqual([]);
  });

  it('курсы не признали модуль — polis не зовётся', async () => {
    courses.answer(GetCoursesIncludingModuleUcDef, () => ok({ courseIds: [] }));

    expect(expectOk(await ask())).toStrictEqual({ userId: APPLICANT });
    expect(questionnaires.received).toEqual([]);
  });

  it.each([
    [
      'поток',
      () =>
        streams.answer(GetStreamUcDef, () => CoreErrors.SERVER_INTERNAL.err()),
    ],
    [
      'курсы',
      () =>
        courses.answer(GetCoursesIncludingModuleUcDef, () =>
          CoreErrors.SERVER_INTERNAL.err(),
        ),
    ],
    [
      'polis',
      () =>
        questionnaires.answer(ListPersonAnswersUcDef, () =>
          CoreErrors.SERVER_INTERNAL.err(),
        ),
    ],
  ])('не ответил сосед (%s) — его отказ', async (_, arrange) => {
    arrange();

    expectErr(await ask(), 'SERVER_INTERNAL');
  });
});
