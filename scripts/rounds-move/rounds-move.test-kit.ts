import { join } from 'node:path';
import { pastCoursePools } from '@o-scl/domain/wish/testing';
import { testUuid } from 'dmg-core/testing';
import { OldRecordFiles } from './old-records';
import type {
  OldQuestionnaire,
  OldRecords,
  OldReview,
  OldWindow,
} from './rounds-move.types';

// Прежние записи вымышленных людей: из них же собран `rounds.example.json`.

export const COURSE = '29adc3be-873e-47ec-aa30-61f5e6e25d4e';
export const TEST_COURSE = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
export const SCHOOL_POLIS = testUuid('полис школы');

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const T0 = Date.UTC(2026, 9, 1, 10);
/** День `n` от первой записи, к часу `hour`. */
export const day = (n: number, hour = 0) => T0 + n * DAY + hour * HOUR;
/** День выгрузки: все окна уже закрыты. */
export const EXPORTED_AT = day(90);

export const person = (name: string) => testUuid(`человек:${name}`);
export const STREAM = testUuid('поток');
export const MENTOR = person('ментор');

export const oldWindow = (
  uuid: string,
  subject: string,
  over: Partial<OldWindow> = {},
): OldWindow => {
  const createdAt = over.createdAt ?? day(1);
  return {
    ...{ uuid: testUuid(uuid), scopeId: STREAM, subjectId: person(subject) },
    ...{ createdAt, expiresAt: createdAt + 7 * DAY, participants: [] },
    payload: { subjectOutcome: 'completed_passed', mentorId: MENTOR },
    ...over,
  };
};

export const oldReview = (
  uuid: string,
  { uuid: campaignId, scopeId }: OldWindow,
  over: Pick<OldReview, 'authorId' | 'recipientId' | 'direction'> &
    Partial<OldReview>,
): OldReview => ({
  ...{ uuid: testUuid(uuid), campaignId, scopeId },
  ...{ createdAt: day(2), text: `Отзыв: ${uuid}` },
  ...over,
});

type Asks = OldQuestionnaire['questionPool']['questions'];
type Answers = OldQuestionnaire['answers'];

/**
 * Вопросы курса, как их хранила прежняя анкета: на день переноса, а не из пула —
 * нынешние вопросы у курса другие, и перенос обязан взять их из записи.
 */
export const questionsOf = (courseId: keyof typeof pastCoursePools): Asks =>
  pastCoursePools[courseId].questions as Asks;

/** Ответы по порядку, через час: код вопроса — код варианта и слова. */
export const answers = (
  from: number,
  told: Readonly<Record<string, string | readonly [string, string]>>,
): Answers =>
  Object.entries(told).map(([questionCode, said], at) => {
    const [answerCode = '', answerText] = [said].flat();
    const answeredAt = from + (at + 1) * HOUR;
    return {
      ...{ questionCode, answerCode, answeredAt },
      ...(answerText !== undefined && { answerText }),
    };
  });

export const oldQuestionnaire = (
  uuid: string,
  respondent: string,
  over: Partial<OldQuestionnaire> = {},
): OldQuestionnaire => {
  const createdAt = over.createdAt ?? day(3);
  return {
    ...{ uuid: testUuid(uuid), respondentId: person(respondent) },
    ...{ kind: 'standard', status: 'completed', createdAt },
    completedAt: createdAt + DAY,
    ownerInfo: { courseId: TEST_COURSE },
    questionPool: { questions: questionsOf(TEST_COURSE) },
    answers: answers(createdAt, {
      experience_level: 'novice',
      goal_text: ['text', 'Хочу написать свою игру'],
      study_format: 'evening,weekend',
    }),
    ...over,
  } as OldQuestionnaire;
};

/** Общее начало анкеты курса, до выбора темпа. */
const START = {
  how_found: ['friends,other', 'Увидел объявление в библиотеке'],
  interest_reason: 'free,professionals',
  experience: 'beginner',
  language: 'js_ts',
  format: 'offline',
  goals: 'fullstack',
} as const;

const inCourse = {
  ownerInfo: { courseId: COURSE },
  questionPool: { questions: questionsOf(COURSE) },
} as const;

/** Самый длинный отзыв, который принимала школа, — 3500 знаков. */
export const LONGEST = 'Объясняет терпеливо и всегда находит пример. '
  .repeat(80)
  .slice(0, 3499)
  .concat('!');

/** Записи образца: по одной на каждый случай переноса. */
export const sample = (): OldRecords => {
  const mates = [person('соученица'), person('соученик')];
  const full = oldWindow('написали все', 'студент', {
    participants: mates,
    payload: {
      ...{ subjectOutcome: 'completed_passed', mentorId: MENTOR },
      moduleOutcome: 'advanced',
    },
  });
  const partial = oldWindow('написал не всем', 'соученица', {
    ...{
      createdAt: day(10),
      participants: [person('студент'), ...mates.slice(1)],
    },
    payload: { subjectOutcome: 'completed_not_passed', mentorId: MENTOR },
  });
  const empty = oldWindow('пустое', 'ушедший', {
    ...{ createdAt: day(20) },
    payload: { subjectOutcome: 'dropped', mentorId: MENTOR, leftBy: 'self' },
  });
  const left = oldWindow('не начинал', 'не начинавший', {
    ...{ createdAt: day(30), updatedAt: day(30) },
    payload: {
      ...{ subjectOutcome: 'never_started', mentorId: MENTOR },
      leftBy: 'stopped',
    },
  });
  const [her = '', him = ''] = mates;
  const [me, mentor] = [person('студент'), MENTOR];
  return {
    windows: [left, full, partial, empty],
    reviews: [
      oldReview('о студенте', full, {
        ...{ authorId: mentor, recipientId: me, direction: 'mentor_student' },
        ...{ text: LONGEST, createdAt: day(1, 5) },
      }),
      oldReview('о менторе', full, {
        ...{ authorId: me, recipientId: mentor, direction: 'student_mentor' },
        // Последним, хотя в листе ментор — первый
        ...{ text: 'Отвечал в тот же день.\nСпасибо!', createdAt: day(5) },
      }),
      oldReview('о соученице', full, {
        ...{ authorId: me, recipientId: her, direction: 'student_student' },
        createdAt: day(2, 1),
      }),
      oldReview('о соученике', full, {
        ...{ authorId: me, recipientId: him, direction: 'student_student' },
        ...{ createdAt: day(3), updatedAt: day(4) },
      }),
      oldReview('только один', partial, {
        ...{ authorId: her, recipientId: him, direction: 'student_student' },
        createdAt: day(12),
      }),
      oldReview('о не начинавшем', left, {
        ...{ authorId: mentor, direction: 'mentor_student' },
        ...{ recipientId: person('не начинавший'), createdAt: day(31) },
      }),
    ],
    questionnaires: [
      oldQuestionnaire('базовый', 'желающая', {
        ...{ ...inCourse, createdAt: day(40) },
        completedAt: day(41),
        answers: answers(day(40), {
          ...{ ...START, intensity: 'base', base_days: 'mon,wed' },
          base_time: '18_20',
          goal_text: ['text', 'Хочу сменить работу.\nНачну с малого.'],
        }),
      }),
      oldQuestionnaire('интенсив', 'желающий', {
        ...{ ...inCourse, createdAt: day(42), updatedAt: day(43) },
        completedAt: day(43),
        answers: answers(day(42), {
          ...{ ...START, how_found: 'other', intensity: 'intensive' },
          ...{
            intensive_time: 'any',
            goal_text: ['text', 'Стать программистом'],
          },
        }),
      }),
      oldQuestionnaire('тестовый курс', 'студент', { createdAt: day(44) }),
      oldQuestionnaire('прерванная', 'передумавший', {
        ...{ ...inCourse, status: 'abandoned', abandonReason: 'by_user' },
        ...{ createdAt: day(45), updatedAt: day(46) },
        answers: answers(day(45), {
          how_found: START.how_found,
          interest_reason: 'content',
        }),
      }),
      oldQuestionnaire('брошенная сразу', 'передумавший', {
        ...{ ...inCourse, status: 'abandoned', abandonReason: 'timeout' },
        ...{ createdAt: day(47), updatedAt: day(54), answers: [] },
      }),
      oldQuestionnaire('идущая', 'сомневающаяся', {
        ...{ ...inCourse, status: 'in_progress', createdAt: day(80) },
        answers: answers(day(80), { ...START, intensity: 'base' }),
      }),
    ],
  };
};

/** Записи — в прежние файлы каталога; лишнее поле и порядок чужие. */
export const putRecords = async (
  dir: string,
  { windows, reviews, questionnaires }: OldRecords,
): Promise<void> => {
  const { WINDOWS, REVIEWS, QUESTIONNAIRES } = OldRecordFiles;
  const files = [
    [WINDOWS, windows.map((it) => ({ ...it, context: 'stream_fate' }))],
    [REVIEWS, reviews],
    [QUESTIONNAIRES, questionnaires],
  ] as const;
  for (const [file, rows] of files) {
    await Bun.write(join(dir, file), JSON.stringify(rows));
  }
};
