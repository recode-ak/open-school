import { type CourseView, GetCourseUcDef } from '@o-scl/domain/course/contract';
import type { RespondentView } from '@o-scl/domain/questionnaire/contract';
import {
  GetRespondentViewUcDef,
  QuestionnaireErrors,
} from '@o-scl/domain/questionnaire/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { QuestionnaireScreenDef } from '@o-scl/ui';
import { type DomainError, ErrorDef, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { QuestionnaireTestSet } from './questionnaire-test-set.test-kit';

// Мир тестов кода анкеты: единственное чтение экрана и уведомлений —
// `getRespondentView`; что он отвечает, задаёт вид мира, а действия теста
// меняют его (перечитывание видит новое). Тексты и имена вымышленные.

/** Анкета, респондент и курс мира. */
export const QUESTIONNAIRE_ID = '00000000-0000-4000-8000-000000000042';
export const RESPONDENT_ID = '00000000-0000-4000-8000-000000000007';
export const COURSE_ID = '7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';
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

/** Варианты ответа: опыт (одиночный) и интересы (множественный). */
export const EXPERIENCE = [
  { code: 'novice', label: 'Новичок' },
  { code: 'mid', label: 'Средний' },
  { code: 'pro', label: 'Опытный' },
] as const;
export const TOPICS = [
  { code: 'fe', label: 'Фронтенд' },
  { code: 'be', label: 'Бэкенд' },
  { code: 'ops', label: 'DevOps' },
] as const;

/** Вариант «Другое»: после выбора просит уточнение текстом. */
const OTHER = { code: 'other', label: 'Другое', withText: true } as const;
/** Источники знакомства со школой и «Другое» — вопрос возврата и уточнения (одиночный). */
export const HEARD_OTHER = [
  { code: 'friends', label: 'Через знакомых' },
  { code: 'instagram', label: 'Инстаграм' },
  OTHER,
] as const;
export const TOPICS_OTHER = [...TOPICS, OTHER] as const;

/** Шкала Лайкерта 1–5: подписи как в домене. */
export const SCALE = [
  { code: '1', label: 'Полностью не согласен' },
  { code: '2', label: 'Скорее не согласен' },
  { code: '3', label: 'Нейтрально / затрудняюсь ответить' },
  { code: '4', label: 'Скорее согласен' },
  { code: '5', label: 'Полностью согласен' },
] as const;

const base = {
  questionnaireId: QUESTIONNAIRE_ID,
  kind: 'standard',
  status: 'in_progress',
} as const;

/** Виды анкеты глазами респондента — ответ `getRespondentView` по состояниям. */
export class RespondentViews {
  private constructor() {}

  /** Первый вопрос 1 из 3, один выбор, без прежнего ответа и без предыдущего; пул дал приглашение, которое экран «Вопроса» не берёт. */
  static single(extra: Partial<RespondentView> = {}): RespondentView {
    return {
      ...base,
      inviteText: 'Приглашаем пройти короткий опрос',
      question: {
        code: 'q1',
        kind: 'single',
        text: 'Какой у тебя опыт?',
        options: [...EXPERIENCE],
        index: 1,
        total: 3,
      },
      ...extra,
    };
  }

  /** Вопрос 2 из 3, несколько вариантов, без прежнего ответа; предыдущий вопрос есть. */
  static multiple(): RespondentView {
    return {
      ...base,
      question: {
        code: 'q2',
        kind: 'multiple',
        text: 'Что интересно?',
        options: [...TOPICS],
        index: 2,
        total: 3,
        hasPrevious: true,
      },
    };
  }

  /** Вопрос 3 из 3, свободный текст, без прежнего ответа; предыдущий вопрос есть. */
  static text(): RespondentView {
    return {
      ...base,
      question: {
        code: 'q3',
        kind: 'text',
        text: 'Расскажи о себе',
        options: [],
        index: 3,
        total: 3,
        hasPrevious: true,
      },
    };
  }

  /** Возврат к одиночному вопросу 2 из 3: прежний ответ «Другое: «Telegram-канал»», предыдущий вопрос есть. */
  static returned(): RespondentView {
    return {
      ...base,
      question: {
        code: 'q2',
        kind: 'single',
        text: 'Как ты узнал о школе?',
        options: [...HEARD_OTHER],
        index: 2,
        total: 3,
        answer: { codes: ['other'], text: 'Telegram-канал' },
        hasPrevious: true,
      },
    };
  }

  /** Возврат к множественному вопросу 2 из 3: прежний ответ «Фронтенд» и «Другое: «Rust»». */
  static returnedMultiple(): RespondentView {
    return {
      ...base,
      question: {
        code: 'q2',
        kind: 'multiple',
        text: 'Что интересно?',
        options: [...TOPICS_OTHER],
        index: 2,
        total: 3,
        answer: { codes: ['fe', 'other'], text: 'Rust' },
        hasPrevious: true,
      },
    };
  }

  /** Возврат к текстовому вопросу 3 из 3: прежний ответ-текст. */
  static returnedText(): RespondentView {
    return {
      ...base,
      question: {
        code: 'q3',
        kind: 'text',
        text: 'Расскажи о себе',
        options: [],
        index: 3,
        total: 3,
        answer: { codes: [], text: 'Люблю JavaScript' },
        hasPrevious: true,
      },
    };
  }

  /** Шаг уточнения: выбор «Другое» записан, ждётся текст; предыдущий вопрос есть. */
  static clarify(kind: 'single' | 'multiple' = 'single'): RespondentView {
    const multiple = kind === 'multiple';
    return {
      ...base,
      question: {
        code: 'q2',
        kind,
        text: multiple ? 'Что интересно?' : 'Как ты узнал о школе?',
        options: [...(multiple ? TOPICS_OTHER : HEARD_OTHER)],
        index: 2,
        total: 3,
        answer: { codes: multiple ? ['fe', 'other'] : ['other'] },
        clarifying: true,
        hasPrevious: true,
      },
    };
  }

  /** Приглашение Лайкерта: статус `invited`, вопроса ещё нет. */
  static invited(): RespondentView {
    return {
      questionnaireId: QUESTIONNAIRE_ID,
      kind: 'likert',
      status: 'invited',
      inviteText: 'Оцени работу коллеги, пожалуйста',
      whyText: 'Это помогает ему расти',
    };
  }

  /** Вопрос 1 из 4 анкеты Лайкерта: пять вариантов шкалы. */
  static scale(): RespondentView {
    return {
      questionnaireId: QUESTIONNAIRE_ID,
      kind: 'likert',
      status: 'in_progress',
      question: {
        code: 'm1',
        kind: 'single',
        text: 'Пишет код чисто',
        options: [...SCALE],
        index: 1,
        total: 4,
      },
    };
  }

  /** Анкета завершена: есть текст завершения. */
  static completed(): RespondentView {
    return {
      questionnaireId: QUESTIONNAIRE_ID,
      kind: 'standard',
      status: 'completed',
      completionText: 'Спасибо за ответы!',
    };
  }

  /** Анкета прервана. */
  static abandoned(): RespondentView {
    return {
      questionnaireId: QUESTIONNAIRE_ID,
      kind: 'standard',
      status: 'abandoned',
    };
  }
}

/** Отказ UC на проводе. */
export const refuse = (error: DomainError) => err(ErrorDef.serialize(error));

/** Отказы домена анкеты, которые экран перехватывает. */
export const REFUSALS = {
  notCurrent: () => refuse(QuestionnaireErrors.QUESTION_NOT_CURRENT.make()),
  notInProgress: () => refuse(QuestionnaireErrors.NOT_IN_PROGRESS.make()),
  notActive: () => refuse(QuestionnaireErrors.NOT_ACTIVE.make()),
  notInvited: () => refuse(QuestionnaireErrors.NOT_INVITED.make()),
  invalidAnswer: () => refuse(QuestionnaireErrors.INVALID_ANSWER.make()),
  noPrevious: () => refuse(QuestionnaireErrors.NO_PREVIOUS_QUESTION.make()),
  notPending: () =>
    refuse(QuestionnaireErrors.CLARIFICATION_NOT_PENDING.make()),
  noAnswer: () => refuse(QuestionnaireErrors.NO_ANSWER_TO_KEEP.make()),
};

/** Мир анкеты: что сейчас видит респондент; действия теста подменяют вид. */
export class QuestionnaireWorld {
  constructor(private view: RespondentView) {}

  /** Респондент теперь видит `view` (анкета ушла вперёд или закрылась). */
  show(view: RespondentView): this {
    this.view = view;
    return this;
  }

  /** Исполнитель на заглушках: `getRespondentView` отвечает текущим видом. */
  kit(): RuntimeKit {
    const kit = new RuntimeKit(QuestionnaireTestSet.codes());
    kit.ucs.answer(GetRespondentViewUcDef, () => ok(this.view));
    return kit;
  }
}

/** Адрес экрана анкеты по параметрам; без параметров — «Вопрос» по ссылке. */
export const addressOf = (
  params: { intro?: boolean; picked?: string[] } = {},
) =>
  QuestionnaireScreenDef.at({ questionnaireId: QUESTIONNAIRE_ID, ...params });

/** Ожидаемый исход «перешёл на экран анкеты с этими параметрами». */
export const movedWithin = (params: Record<string, unknown>) =>
  movedTo('questionnaire', { questionnaireId: QUESTIONNAIRE_ID, ...params });

/** Payload событий анкеты (`continueInvite`, `invited`): респондент и курс владельца. */
export const payloadOf = (
  ownerInfo: Record<string, unknown> = { courseId: COURSE_ID },
) => ({
  questionnaireId: QUESTIONNAIRE_ID,
  respondentId: RESPONDENT_ID,
  kind: 'standard' as const,
  ownerInfo,
});

/** Payload `abandoned`: то же и причина прерывания. */
export const abandonedPayloadOf = (
  reason: 'timeout' | 'by_user' | 'declined',
  ownerInfo: Record<string, unknown> = { courseId: COURSE_ID },
) => ({ ...payloadOf(ownerInfo), reason });

/** Чтение уведомления: анкета и курс отвечают, названия — из мира. */
export const readsOf = (view: RespondentView = RespondentViews.multiple()) =>
  new ReadStub()
    .answer(GetRespondentViewUcDef, ok(view))
    .answer(GetCourseUcDef, ok(courseViewOf()));
