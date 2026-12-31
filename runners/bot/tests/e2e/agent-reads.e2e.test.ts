import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { U7_SCHOOL_ID } from '@o-scl/assembly';
import { DerivedPolisIds, GroupParticipantId } from '@o-scl/assembly/testing';
import { OpenSchoolAgentManifest } from '@o-scl/domain';
import { ReviewRound } from '@o-scl/domain/peer-review/contract';
import {
  FinishAnswerUcDef,
  OpenRoundUcDef,
  QuestionnairesModuleDef,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  DeclineEnrollmentRequestUcDef,
  StreamModuleDef,
  SyncOrganizerTasksJobDef,
} from '@o-scl/domain/stream/contract';
import {
  COURSE_ROUND_PART,
  CreateCourseWishUcDef,
  FinishCourseQuestionnaireUcDef,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import { testUuid } from 'dmg-core/testing';
import { AgentProbe } from '../helpers/agent-probe';
import type { AgentRead, AgentSeen } from '../helpers/agent-probe.types';
import { worldAnchor } from '../helpers/test-app';
import {
  deterministicUuid,
  ORGANIZER_TASKS_WORLD,
  type WorldDefinition,
} from '../worlds';

// Каждое открытое чтение вызвано на мире тем, кому оно открыто: по телу запроса
// видно, что уходит модели. Номера людей — длинные, чтобы не совпасть с uuid.

const AT = worldAnchor(ORGANIZER_TASKS_WORLD).getTime();
const HOUR = 60 * 60 * 1000;
const COURSE = 'fafafafa-baba-4aba-8aba-babababababa';
const MODULE = 'a0a0a0a0-a0a0-a0a0-a0a0-a0a0a0a0a0a0';
const LESSON = 'c0c0c0c0-c0c0-c0c0-c0c0-c0c0c0c0c0c0';
const STEP = 'd0d0d0d0-d0d0-d0d0-d0d0-d0d0d0d0d0d0';
const DONE = 'e2e2e2e2-e2e2-e2e2-e2e2-e2e2e2e2e2e2';
const LIVE = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';
const OPEN = 'e0e0e0e0-e0e0-e0e0-e0e0-e0e0e0e0e0e0';
const ANDREY = '33333333-3333-3333-3333-333333333333';
const MENTOR = '44444444-4444-4444-4444-444444444444';
const CANDIDATE = '22222222-2222-2222-2222-222222222222';
const ANDREY_LIVE = 'f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0';
const MARINA_LIVE = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1';
const REQUEST = testUuid('agent-reads:request');

/** Курс с анкетой; модуль набираемого потока в него входит. */
const POOL_COURSE = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
/** Слово в анкете, которую не закончили: его видит только автор. */
const DRAFT = 'Боюсь потерять работу';
const GOAL = 'Хочу стать разработчиком';
/** Слова круга, чьи ответы персональные. */
const PERSONAL = 'Только для своих';
/** Поток в наборе с кодовым словом. */
const KEYED = 'e4e4e4e4-e4e4-e4e4-e4e4-e4e4e4e4e4e4';
const KEY = 'secret123';

/** Запись участника группы — под ключом человека. */
const participant = (key: string) =>
  GroupParticipantId.of(U7_SCHOOL_ID, deterministicUuid(`person:${key}`));

const persons = (ORGANIZER_TASKS_WORLD.persons ?? []).map((person, i) => ({
  ...person,
  uuid: person.uuid ?? deterministicUuid(`person:${person.key}`),
  telegramId: 7_700_000_100 + i,
}));

const WORLD: WorldDefinition = {
  ...ORGANIZER_TASKS_WORLD,
  name: 'agent-reads',
  persons,
  students: [
    ...(ORGANIZER_TASKS_WORLD.students ?? []).map((student) =>
      student.uuid === ANDREY_LIVE
        ? {
            ...student,
            steps: [
              {
                stepId: STEP,
                status: 'completed' as const,
                issuedAt: 'T-15d',
                completedAt: 'T-14d',
              },
              {
                stepId: 'd1d1d1d1-d1d1-d1d1-d1d1-d1d1d1d1d1d1',
                status: 'issued' as const,
                issuedAt: 'T-14d',
              },
            ],
            currentStepId: 'd1d1d1d1-d1d1-d1d1-d1d1-d1d1d1d1d1d1',
          }
        : student,
    ),
    {
      key: 'agent-reads-request',
      uuid: REQUEST,
      personKey: 'candidate',
      streamKey: 'stream-0-enrollment',
      enrolledAt: 'T-3d',
      status: 'requested',
    },
  ],
};

const ASKED = {
  mentor: testUuid('agent-reads:asked-mentor'),
  student: testUuid('agent-reads:asked-student'),
};

const roundOf = (roundId: string, askedIds: typeof ASKED) =>
  new ReviewRound({
    ...{ roundId, askedIds },
    polisId: new DerivedPolisIds(U7_SCHOOL_ID, LIVE).polisId,
    key: { scopeId: LIVE, subjectId: ANDREY, fateKind: 'completed' },
    ...{ mentorId: MENTOR, settledAt: AT },
    fate: { outcome: 'completed_passed', participantIds: [] },
  }).input();

/** Ментор и Андрей сказали друг о друге: круг закрыт. */
const tellIn = async (
  probe: AgentProbe,
  askedIds: typeof ASKED,
  words: string,
) => {
  for (const [by, askedId, part, personId] of [
    ['dev', askedIds.mentor, 'student', ANDREY],
    ['andrey', askedIds.student, 'mentor', MENTOR],
  ] as const) {
    await probe.run(
      QuestionnairesModuleDef,
      SaveAnswerUcDef.command({
        ...{ askedId, part, personId, question: 'text' },
        said: { words: `${words}: ${part}` },
      }),
      by,
    );
    await probe.run(
      QuestionnairesModuleDef,
      FinishAnswerUcDef.command({ askedId }),
      by,
    );
  }
};

/** Закрытый круг об Андрее: в файлах мира кругов нет, они в polis. */
const holdRound = async (probe: AgentProbe) => {
  const round = roundOf(testUuid('agent-reads:round'), ASKED);
  await probe.run(QuestionnairesModuleDef, OpenRoundUcDef.command(round));
  await tellIn(probe, ASKED, 'Отзыв');
};

const read = (tool: string, input: object = {}): AgentRead => ({ tool, input });
const nameOf = ({ tool }: AgentRead) => tool.split('__')[1] ?? tool;

/** Кто что спрашивает: каждое открытое чтение — хотя бы одним, кому оно открыто. */
const READS: Readonly<Record<string, readonly AgentRead[]>> = {
  admin: [
    read('user__getUsersByIds', {
      userIds: persons.map(({ uuid }) => uuid),
    }),
    read('peer-review__listStreamReviews', { streamId: LIVE }),
  ],
  dev: [
    read('course__getStep', { stepId: STEP }),
    read('course__getModuleSnapshot', { moduleId: MODULE }),
    read('stream__getStream', { streamId: LIVE }),
    read('stream__listStreamCards'),
    read('stream__getStreamEnrollmentKey', { streamId: KEYED }),
    read('stream__getStreamMembers', { streamId: LIVE }),
    read('stream__getStreamProgress', { streamId: LIVE }),
    read('stream__getStreamStep', { streamId: LIVE, stepId: STEP }),
    read('stream__getStreamLessonSteps', {
      streamId: LIVE,
      lessonIds: [LESSON],
    }),
    read('stream__previewStreamContentSync', { streamId: LIVE }),
    read('stream__getUserMentoring', { userId: MENTOR }),
    read('stream__listEnrollmentRequests', { streamId: OPEN }),
    read('stream__getStudentIdle', { streamId: LIVE, studentId: ANDREY_LIVE }),
    read('stream__getNextStreamNumber'),
    read('stream__getStudentProgress', { studentId: ANDREY_LIVE }),
    read('stream__getStudentHistory', {
      streamId: LIVE,
      studentId: ANDREY_LIVE,
    }),
    read('wish__getRequestQuestionnaire', { studentId: REQUEST }),
    read('peer-review__listPersonReviews', { userId: MENTOR }),
    read('member__listClosedChannels', { userIds: [ANDREY, MENTOR] }),
  ],
  candidate: [
    read('stream__getStudentWait', { studentId: REQUEST, what: 'enrollment' }),
    read('wish__listUserWishes'),
  ],
  'school-organizer': [
    read('stream__listAlumniReview'),
    read('stream__getGroupJoinRequest', {
      participantId: participant('aliya'),
    }),
    read('stream__getGroupOutsider', { participantId: participant('askar') }),
    read('stream__listGroupOutsiders'),
    read('task__listMyTasks'),
  ],
  andrey: [
    read('member__getMe'),
    read('stream__listOwnStudents'),
    read('stream__getUserStudy', { userId: ANDREY }),
    read('stream__getStudentInStream', { streamId: LIVE }),
    read('stream__getEnrollmentAttempts', { streamId: LIVE }),
    read('stream__getGroupStanding'),
    read('stream__getGroupInvite'),
    read('stream__getGroupRequestLink'),
    read('wish__listUserWishes'),
  ],
  guest: [
    read('course__listCourses'),
    read('course__getCourse', { courseId: COURSE }),
    read('course__getCourseByModule', { moduleId: MODULE }),
    read('course__getModulePlace', { moduleId: MODULE }),
    read('course__getModule', { moduleId: MODULE }),
    read('course__listModules'),
    read('course__getLesson', { lessonId: LESSON }),
    read('course__getStepsByLessons', { lessonIds: [LESSON] }),
    read('stream__getCourseUsage', { courseId: COURSE }),
    read('stream__getCourseOutcomes', { courseId: COURSE }),
  ],
};

/** Ответ чтения; отказ — слова, а не JSON. */
const answer = ({ text }: AgentSeen) => JSON.parse(text);
const refused = ({ text }: AgentSeen) => !/^[[{]/.test(text);

describe('E2E: чтения агента — что уходит модели', () => {
  let probe: AgentProbe;
  let seen: AgentSeen[];
  const seenBy = (name: string) => {
    const found = seen.find(({ read: it }) => nameOf(it) === name);
    if (found === undefined) throw new Error(`Чтение ${name} не вызвано`);
    return found;
  };

  /** «Хочу» на курс с анкетой. */
  const start = async (person: string): Promise<string> => {
    const command = CreateCourseWishUcDef.command({ courseId: POOL_COURSE });
    const { questionnaireId } = await probe.run(WishModuleDef, command, person);
    if (questionnaireId === undefined) throw new Error('анкеты нет');
    return questionnaireId;
  };

  /** Ответ на вопрос: цель — словами, прочие — код варианта. */
  const say = (
    person: string,
    askedId: string,
    question: string,
    answer: string,
  ) => {
    const said =
      question === 'goal_text' ? { words: answer } : { options: [answer] };
    const place = { part: COURSE_ROUND_PART, question };
    const command = SaveAnswerUcDef.command({ askedId, ...place, said });
    return probe.run(QuestionnairesModuleDef, command, person);
  };

  beforeAll(async () => {
    probe = await AgentProbe.create('agent-reads', WORLD);
    // Задачи организатора заводит сверка: без неё в «На мне» пусто.
    await probe.runJob(StreamModuleDef, SyncOrganizerTasksJobDef);
    const questionnaireId = await start('candidate');
    await say('candidate', questionnaireId, 'experience_level', 'novice');
    await say('candidate', questionnaireId, 'goal_text', GOAL);
    await say('candidate', questionnaireId, 'study_format', 'evening');
    const finish = FinishCourseQuestionnaireUcDef.command({ questionnaireId });
    await probe.run(WishModuleDef, finish, 'candidate');
    const draft = await start('andrey');
    await say('andrey', draft, 'experience_level', 'novice');
    await say('andrey', draft, 'goal_text', DRAFT);
    await holdRound(probe);
    seen = [];
    for (const [person, reads] of Object.entries(READS)) {
      seen.push(...(await probe.ask(person, reads)));
    }
  });
  afterAll(() => probe.dispose());

  test('каждое открытое чтение отвечает тому, кому открыто', () => {
    expect(seen.filter(refused)).toEqual([]);
    expect([...new Set(seen.map(({ read: it }) => nameOf(it)))].sort()).toEqual(
      OpenSchoolAgentManifest.operations.map(({ name }) => name).sort(),
    );
    expect(answer(seenBy('listMyTasks')).total).toBe(2);
    expect(answer(seenBy('getRequestQuestionnaire'))).toMatchObject({
      questionnaire: {
        answers: [{ choices: ['Новичок'] }, { text: GOAL }, {}],
      },
    });
  });

  test('номеров Telegram и слов незаконченной анкеты нет ни в одном теле', () => {
    const outside = probe.bodies.join('\n');
    const people = answer(seenBy('getUsersByIds')).users;
    expect(people).toHaveLength(persons.length);
    for (const { telegramId } of people) expect(telegramId).toBe('[redacted]');
    for (const { telegramId } of persons) {
      expect(outside).not.toContain(String(telegramId));
    }
    expect(outside).not.toContain(DRAFT);
  });

  test('моментов в миллисекундах нет ни в одном ответе', () => {
    const raw = seen.filter(({ text }) =>
      /(?<!\d)1[78]\d{11}(?!\d)/.test(text),
    );
    expect(raw.map(({ read: it }) => nameOf(it))).toEqual([]);
    const [review] = answer(seenBy('listPersonReviews')).reviews;
    expect(review.writtenAt).toMatch(/^[а-я]{2}, \d+ сентября 2026/);
    // Отзывы открыты всем: автор и слова модели видны
    expect(review).toMatchObject({ authorId: ANDREY, text: 'Отзыв: mentor' });
    expect(answer(seenBy('listStreamReviews')).total).toBe(2);
  });

  test('«как я иду»: число шагов и даты словами', async () => {
    const [progress, history] = await probe.ask('andrey', [
      read('stream__getStudentProgress', { studentId: ANDREY_LIVE }),
      read('stream__getStudentHistory', {
        streamId: LIVE,
        studentId: ANDREY_LIVE,
      }),
    ]);
    expect(answer(progress as AgentSeen).progress.module).toMatchObject({
      completed: 1,
      total: 5,
    });
    const steps = answer(history as AgentSeen);
    expect(steps).toHaveLength(2);
    expect(steps[0]).toMatchObject({
      issuedAt: 'вт, 8 сентября 2026 г. в 09:00',
      completedAt: 'ср, 9 сентября 2026 г. в 09:00',
    });
  });

  test('кодовое слово — ментору потока; студент и чужой ментор получают слова отказа', async () => {
    const word = [
      read('stream__getStreamEnrollmentKey', { streamId: KEYED }),
      read('stream__getStream', { streamId: KEYED }),
    ];
    const [own] = await probe.ask('dev', word);
    expect(answer(own as AgentSeen)).toEqual({ enrollmentKey: KEY });

    for (const person of ['andrey', 'mentor2']) {
      const before = probe.bodies.length;
      const [key] = await probe.ask(person, word);
      expect(key?.text).toBe('Недостаточно прав для правки потока');
      expect(probe.bodies.slice(before).join('\n')).not.toContain(KEY);
    }
  });

  test('анкета курса — подавшему, организатору и ментору потока, пока заявка ждёт; прочим отказ без её слов', async () => {
    const reads = [
      read('wish__getRequestQuestionnaire', { studentId: REQUEST }),
    ];
    const heard = async (person: string) => {
      const before = probe.bodies.length;
      const [got] = await probe.ask(person, reads);
      return { got, bodies: probe.bodies.slice(before).join('\n') };
    };
    const expectDenied = async (person: string) => {
      const { got, bodies } = await heard(person);
      expect(got?.text).toBe(
        'Анкету читают тот, кто её заполнил, организаторы школы и ментор потока, пока заявка ждёт решения.',
      );
      expect(bodies).not.toContain(GOAL);
    };
    const expectRead = async (person: string) =>
      expect((await heard(person)).got?.text).toContain(GOAL);

    // id заявки подавший узнаёт у агента: она среди его записей.
    const [own] = await probe.ask('candidate', [
      read('stream__listOwnStudents', {}),
    ]);
    expect(own?.text).toContain(REQUEST);
    await expectRead('candidate');
    await expectRead('school-organizer');
    for (const person of ['andrey', 'mentor2', 'admin', 'guest']) {
      await expectDenied(person);
    }

    await probe.run(
      StreamModuleDef,
      DeclineEnrollmentRequestUcDef.command({
        ...{ streamId: OPEN, studentId: REQUEST, reason: 'Набор закрыт' },
      }),
      'dev',
    );
    await expectDenied('dev');
    await expectRead('candidate');
    await expectRead('school-organizer');
  });

  test('персонального среди отзывов нет: ни анкеты курса, ни круга в полисе потока', async () => {
    const mine = {
      mentor: testUuid('agent-reads:personal-mentor'),
      student: testUuid('agent-reads:personal-student'),
    };
    const round = roundOf(testUuid('agent-reads:personal'), mine);
    await probe.run(
      QuestionnairesModuleDef,
      OpenRoundUcDef.command({ ...round, personal: true }),
    );
    await tellIn(probe, mine, PERSONAL);
    const before = probe.bodies.length;
    const got = await probe.ask('dev', [
      read('peer-review__listPersonReviews', { userId: CANDIDATE }),
      read('peer-review__listPersonReviews', { userId: MENTOR }),
      read('peer-review__listStreamReviews', { streamId: LIVE }),
    ]);

    // Анкету отсеивают уже полис и роль: в число она тоже не входит
    expect(answer(got[0] as AgentSeen)).toMatchObject({
      reviews: [],
      total: 0,
    });
    expect(answer(got[1] as AgentSeen).reviews).toHaveLength(1);
    expect(answer(got[2] as AgentSeen).reviews).toHaveLength(2);
    const outside = probe.bodies.slice(before).join('\n');
    expect(outside).toContain('Отзыв: mentor');
    for (const words of [PERSONAL, GOAL]) expect(outside).not.toContain(words);
  });

  test('итоги курса — числа законченных потоков', () => {
    expect(answer(seenBy('getCourseOutcomes'))).toEqual({
      started: 2,
      passed: 1,
      notMastered: 0,
      unfinished: 0,
      noOutcome: 0,
      left: { total: 1, voluntary: 0, stopped: 0, unknown: 1 },
    });
  });
});
