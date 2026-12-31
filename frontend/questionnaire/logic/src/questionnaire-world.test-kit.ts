import { type CourseView, GetCourseUcDef } from '@o-scl/domain/course/contract';
import {
  AnswerErrors,
  GetMyAnswerUcDef,
  RoundErrors,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { COURSE_ROUND_PART, WishErrors } from '@o-scl/domain/wish/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { QuestionnaireScreenDef } from '@o-scl/ui';
import {
  CoreErrors,
  type DomainError,
  ErrorDef,
  err,
  type InputOf,
  ok,
} from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { QuestionnaireTestSet } from './questionnaire-test-set.test-kit';
import type { MyAnswer, Said } from './shared/questionnaire-steps.types';

// Мир тестов кода анкеты: лист из пяти вопросов с одной веткой и подставной
// polis, который помнит сказанное и отдаёт шаги пути. Правила пути настоящего
// polis — в e2e `wish-questionnaire`. Тексты и имена вымышленные.

export const QUESTIONNAIRE_ID = '00000000-0000-4000-8000-000000000042';
export const RESPONDENT_ID = '00000000-0000-4000-8000-000000000007';
/** Курс-песочница: у него есть слова до первого вопроса и после «Готово». */
export const COURSE_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
export const COURSE_TITLE = 'JavaScript с нуля';

/** Курс мира в полном виде, как его отдаёт `getCourse`: опубликован, без программы. */
export const courseViewOf = (
  uuid: string = COURSE_ID,
  title: string = COURSE_TITLE,
): CourseView => ({
  uuid,
  title,
  description: 'Курс для проверки анкеты',
  authorId: RESPONDENT_ID,
  status: 'published',
  moduleIds: [],
  stages: [],
  createdAt: Date.UTC(2026, 7, 26, 10),
  updatedAt: Date.UTC(2026, 7, 26, 10),
  version: 1,
});

export const EXPERIENCE = [
  { code: 'novice', label: 'Новичок' },
  { code: 'pro', label: 'Опытный' },
];
export const TOPICS = [
  { code: 'fe', label: 'Фронтенд' },
  { code: 'be', label: 'Бэкенд' },
  { code: 'ops', label: 'DevOps' },
];
const OTHER = { code: 'other', label: 'Другое' };
export const HEARD = [
  { code: 'friends', label: 'Через знакомых' },
  { code: 'instagram', label: 'Инстаграм' },
  { ...OTHER, withText: true },
];

type Sheet = MyAnswer['sheet'];
type Asks = Sheet['parts'][number]['questions'][number];

const optionsOf = (options: readonly { code: string; label: string }[]) =>
  options.map(({ code, label }) => ({
    ...{ code, label },
    ...(code === OTHER.code && { clarify: true as const }),
  }));

/** Опыт (один) → у опытного «давно ли» → темы (несколько) → откуда узнал (один) → о себе. */
const QUESTIONS: Asks[] = [
  {
    ...{ code: 'experience', text: 'Какой у тебя опыт?', kind: 'choice' },
    options: optionsOf(EXPERIENCE),
  },
  {
    ...{ code: 'since', text: 'Давно ли пишешь код?', kind: 'words' },
    showIf: [{ question: 'experience', options: ['pro'] }],
  },
  {
    ...{ code: 'topics', text: 'Что интересно?', kind: 'choice', max: 4 },
    options: optionsOf([...TOPICS, OTHER]),
  },
  {
    ...{ code: 'heard', text: 'Как ты узнал о школе?', kind: 'choice' },
    options: optionsOf(HEARD),
  },
  { ...{ code: 'about', text: 'Расскажи о себе', kind: 'words' } },
];

type Told = Readonly<Record<string, Said>>;

/** Ответы на все вопросы новичка. */
export const ALL: Told = {
  experience: { options: ['novice'] },
  topics: { options: ['fe', 'other'], clarify: { other: 'Rust' } },
  heard: { options: ['other'], clarify: { other: 'Подкаст' } },
  about: { words: 'Люблю JavaScript' },
};

/** Ответы на первые `count` вопросов новичка. */
export const told = (count: number): Told =>
  Object.fromEntries(Object.entries(ALL).slice(0, count));

const refuse = (error: DomainError) => err(ErrorDef.serialize(error));

export const REFUSALS = {
  offPath: () => refuse(AnswerErrors.OFF_PATH.make()),
  finished: () => refuse(AnswerErrors.FINISHED.make()),
  tooLong: () => refuse(AnswerErrors.TOO_LONG.make()),
  closed: () =>
    refuse(RoundErrors.CLOSED.make({ by: 'app', closedAt: CLOSED.at })),
  notWhole: () =>
    refuse(AnswerErrors.NOT_WHOLE.make({ part: COURSE_ROUND_PART })),
  notAbandonable: () => refuse(WishErrors.NOT_ABANDONABLE.make()),
  notAsked: () => refuse(AnswerErrors.NOT_ASKED.make()),
  silent: () =>
    refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
};

const CLOSED = { by: 'app', at: Date.UTC(2026, 11, 20) } as const;

/** Подставной polis: что сказано и чем анкета кончилась. */
export class QuestionnaireWorld {
  private end: 'finished' | 'closed' | undefined;

  constructor(private said: Told = {}) {}

  finish(): this {
    this.end = 'finished';
    return this;
  }

  close(): this {
    this.end = 'closed';
    return this;
  }

  /** `getMyAnswer` и `saveAnswer` отвечают по сказанному. */
  kit(): RuntimeKit {
    const kit = new RuntimeKit(QuestionnaireTestSet.codes());
    kit.ucs.answer(GetMyAnswerUcDef, () => ok(this.mine()));
    kit.ucs.answer(SaveAnswerUcDef, ({ input }) => {
      const { question, said } = input as InputOf<typeof SaveAnswerUcDef>;
      if (said) this.said = { ...this.said, [question]: said };
      return ok(this.mine().answer);
    });
    return kit;
  }

  mine(): MyAnswer {
    const steps = QUESTIONS.filter(
      ({ showIf }) => !showIf || showIf.some((on) => this.isChosen(on)),
    ).map(({ code: question }) => {
      const said = this.said[question];
      return {
        ...{ part: COURSE_ROUND_PART, question },
        ...(said
          ? { state: 'answered' as const, said }
          : { state: 'empty' as const }),
      };
    });
    return {
      askedId: QUESTIONNAIRE_ID,
      round: {
        ...{ roundId: '00000000-0000-4000-8000-000000000043' },
        ...{ app: 'open-school', refs: { courseId: COURSE_ID } },
        polisId: '00000000-0000-4000-8000-000000000044',
        occasion: {
          kind: 'course-wish',
          key: COURSE_ID,
          label: 'Анкета курса',
        },
        openedAt: Date.UTC(2026, 11, 10),
        ...(this.end && { closed: CLOSED }),
      },
      sheet: {
        code: 'course',
        parts: [
          {
            ...{ code: COURSE_ROUND_PART, about: 'self' },
            questions: QUESTIONS,
          },
        ],
      },
      answer: {
        state: this.end === 'finished' ? 'finished' : 'started',
        ...{ picked: {}, steps },
        left: steps.filter(({ state }) => state === 'empty').length,
      },
    };
  }

  private isChosen(on: { question: string; options: string[] }): boolean {
    const said = this.said[on.question];
    return (
      !!said &&
      'options' in said &&
      said.options.some((code) => on.options.includes(code))
    );
  }
}

export type AddressExtra = Omit<
  Parameters<typeof QuestionnaireScreenDef.at>[0],
  'questionnaireId'
>;

/** Адрес экрана анкеты; без параметров — первый вопрос без ответа. */
export const addressOf = (extra: AddressExtra = {}) =>
  QuestionnaireScreenDef.at({ questionnaireId: QUESTIONNAIRE_ID, ...extra });

/** Ожидаемый исход «перешёл на экран анкеты с этими параметрами». */
export const movedWithin = (extra: AddressExtra) =>
  movedTo('questionnaire', { questionnaireId: QUESTIONNAIRE_ID, ...extra });

/** Чтения уведомления: анкета мира и курс. */
export const readsOf = (world: QuestionnaireWorld) =>
  new ReadStub()
    .answer(GetMyAnswerUcDef, ok(world.mine()))
    .answer(GetCourseUcDef, ok(courseViewOf()));
