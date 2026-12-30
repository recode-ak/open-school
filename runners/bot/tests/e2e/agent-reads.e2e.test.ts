import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { U7_SCHOOL_ID } from '@o-scl/assembly';
import { DerivedPolisIds, GroupParticipantId } from '@o-scl/assembly/testing';
import { OpenSchoolAgentManifest } from '@o-scl/domain';
import { ReviewRound } from '@o-scl/domain/peer-review/contract';
import type { QuestionnaireState } from '@o-scl/domain/questionnaire/testing';
import {
  FinishAnswerUcDef,
  OpenRoundUcDef,
  QuestionnairesModuleDef,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  StreamModuleDef,
  SyncOrganizerTasksJobDef,
} from '@o-scl/domain/stream/contract';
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
const PRIVATE = testUuid('agent-reads:private');
const COURSE_ANSWERS = testUuid('agent-reads:course-answers');
const UNFINISHED = testUuid('agent-reads:unfinished');

const SECRET = 'Боюсь потерять работу';
const OWNER_MARK = 'метка-владельца-анкеты';
/** Поток в наборе с кодовым словом. */
const KEYED = 'e4e4e4e4-e4e4-e4e4-e4e4-e4e4e4e4e4e4';
const KEY = 'secret123';

/** Анкета из двух вопросов; `asked` — курс и личный ли первый вопрос. */
const questionnaire = (
  uuid: string,
  respondentId: string,
  asked: { courseId: string; secret: boolean; done: boolean },
): QuestionnaireState => ({
  kind: 'standard',
  uuid,
  respondentId,
  status: asked.done ? 'completed' : 'in_progress',
  currentQuestionCode: asked.done ? null : 'q2',
  answers: [
    {
      questionCode: 'q1',
      answerCode: 'text',
      answeredAt: AT - HOUR,
      ...(asked.secret
        ? { answerText: SECRET, sensitive: true }
        : { answerText: 'Хочу стать разработчиком' }),
    },
  ],
  questionPool: {
    questions: [
      {
        question: 'Что привело?',
        questionCode: 'q1',
        type: 'text',
        ...(asked.secret && { sensitive: true }),
      },
      { question: 'Чего ждёшь?', questionCode: 'q2', type: 'text' },
    ],
  },
  ownerInfo: { courseId: asked.courseId, note: OWNER_MARK },
  completedAt: asked.done ? AT - HOUR : null,
  createdAt: AT - 2 * HOUR,
  updatedAt: AT - HOUR,
  version: 0,
});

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
  questionnaires: [
    questionnaire(PRIVATE, CANDIDATE, {
      courseId: testUuid('agent-reads:other-course'),
      secret: true,
      done: true,
    }),
    questionnaire(COURSE_ANSWERS, CANDIDATE, {
      courseId: COURSE,
      secret: false,
      done: true,
    }),
    questionnaire(UNFINISHED, ANDREY, {
      courseId: COURSE,
      secret: true,
      done: false,
    }),
  ],
  wishes: [
    {
      uuid: testUuid('agent-reads:wish'),
      userId: CANDIDATE,
      target: { kind: 'course', courseId: COURSE },
      status: 'confirmed',
      createdAt: AT - HOUR,
      updatedAt: AT - HOUR,
      version: 0,
    },
  ],
};

const ASKED = {
  mentor: testUuid('agent-reads:asked-mentor'),
  student: testUuid('agent-reads:asked-student'),
};

/** Закрытый круг об Андрее: в файлах мира кругов нет, они в polis. */
const holdRound = async (probe: AgentProbe) => {
  const round = new ReviewRound({
    ...{ roundId: testUuid('agent-reads:round'), askedIds: ASKED },
    polisId: new DerivedPolisIds(U7_SCHOOL_ID, LIVE).polisId,
    key: { scopeId: LIVE, subjectId: ANDREY, fateKind: 'completed' },
    ...{ mentorId: MENTOR, settledAt: AT },
    fate: { outcome: 'completed_passed', participantIds: [] },
  });
  await probe.run(
    QuestionnairesModuleDef,
    OpenRoundUcDef.command(round.input()),
  );
  for (const [by, askedId, part, personId] of [
    ['dev', ASKED.mentor, 'student', ANDREY],
    ['andrey', ASKED.student, 'mentor', MENTOR],
  ] as const) {
    await probe.run(
      QuestionnairesModuleDef,
      SaveAnswerUcDef.command({
        ...{ askedId, part, personId, question: 'text' },
        said: { words: `Отзыв: ${part}` },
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

const read = (tool: string, input: object = {}): AgentRead => ({ tool, input });
const nameOf = ({ tool }: AgentRead) => tool.split('__')[1] ?? tool;

/** Кто что спрашивает: каждое открытое чтение — хотя бы одним, кому оно открыто. */
const READS: Readonly<Record<string, readonly AgentRead[]>> = {
  admin: [
    read('user__getUsersByIds', {
      userIds: persons.map(({ uuid }) => uuid),
    }),
    read('questionnaire__getQuestionnaire', { questionnaireId: PRIVATE }),
    read('questionnaire__getQuestionnairesByUser', { userId: CANDIDATE }),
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
    read('questionnaire__getRespondentView', { questionnaireId: UNFINISHED }),
    read('questionnaire__getQuestionnairesByUser', { userId: ANDREY }),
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

  beforeAll(async () => {
    probe = await AgentProbe.create('agent-reads', WORLD);
    // Задачи организатора заводит сверка: без неё в «На мне» пусто.
    await probe.runJob(StreamModuleDef, SyncOrganizerTasksJobDef);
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
    expect(answer(seenBy('getRequestQuestionnaire'))).toHaveProperty(
      'questionnaire.answers.0.text',
    );
  });

  test('номеров Telegram, слов личного ответа, данных владельца анкеты нет ни в одном теле', () => {
    const outside = probe.bodies.join('\n');
    const people = answer(seenBy('getUsersByIds')).users;
    expect(people).toHaveLength(persons.length);
    for (const { telegramId } of people) expect(telegramId).toBe('[redacted]');
    for (const { telegramId } of persons) {
      expect(outside).not.toContain(String(telegramId));
    }
    const [secret] = answer(seenBy('getQuestionnaire')).answers;
    expect(secret).toMatchObject({
      questionCode: 'q1',
      answerCode: '[redacted]',
      answerText: '[redacted]',
    });
    for (const hidden of [SECRET, OWNER_MARK]) {
      expect(outside).not.toContain(hidden);
    }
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

  test('чужая анкета — модель получает слова отказа, данных нет', async () => {
    const before = probe.bodies.length;
    const answers = await probe.ask('guest', [
      read('questionnaire__getQuestionnaire', { questionnaireId: PRIVATE }),
      read('questionnaire__getQuestionnairesByUser', { userId: CANDIDATE }),
    ]);
    expect(answers.map(({ text }) => text)).toEqual([
      'Нет доступа к анкете',
      'Нет доступа к списку анкет пользователя',
    ]);
    expect(probe.bodies.slice(before).join('\n')).not.toContain('q1');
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
