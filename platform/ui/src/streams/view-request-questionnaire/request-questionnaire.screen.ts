import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import {
  AnsweredQuestionVo,
  GetRequestQuestionnaireUcDef,
} from '@o-scl/domain/wish/contract';
import { F } from 'dmg-core';
import { ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ENROLLMENT_REQUEST_EXAMPLE } from '../shared/enrollment-request-data';

const { studentId: REQUEST, studentName: NAME } = ENROLLMENT_REQUEST_EXAMPLE;
const COMPLETED_AT = Date.UTC(2026, 11, 16, 9, 35);
const DAY = 24 * 60 * 60 * 1000;

/** Имя подавшего; профиля нет или чтение отказало — «Студент». */
const Name = v.pipe(
  v.string(),
  v.description('Имя подавшего; профиля нет — «Студент»'),
);

/** Название курса анкеты. */
const CourseTitle = v.optional(
  v.pipe(
    v.string(),
    v.description('Название курса анкеты; не прочитано — нет'),
  ),
);

/** Ответы всех видов: один выбор, текст, несколько, «Другое» с уточнением. */
const ANSWERS = [
  { question: 'Есть ли опыт в программировании?', choices: ['Новичок'] },
  {
    question: 'Чего хочешь достичь за курс?',
    choices: [],
    text: 'Сменить профессию и работать в команде',
  },
  {
    question: 'Когда удобнее заниматься?',
    choices: [
      'Онлайн: живу в другом городе, а так бы выбрал офлайн',
      'Выходные',
    ],
  },
  {
    question: 'Откуда узнал о школе?',
    choices: ['Инстаграм', 'Другое'],
    text: 'в чате школы',
  },
];

/**
 * Анкета подавшего заявку в идущий поток: ответы анкеты курса, только чтение.
 * Вход — вариант «📝 Анкета» карточки заявки в «На мне»; «Назад» беседы — к
 * карточке. Читает организатор школы, а ментор потока — пока заявка ждёт; отказ
 * права — одна фраза без причины (`closed`).
 */
export const RequestQuestionnaireScreenDef = ScreenDef.define({
  name: 'requestQuestionnaire',
  label: '📝 Анкета',
  description:
    'Ответы подавшего заявку на анкету курса по вопросам: курс, имя, когда заполнена; ответы стёр или не заполнял — строка об этом; читать нельзя — кому она видна. Только чтение.',
  hint: 'Прочитай ответы анкеты, прежде чем решать заявку',
  params: v.strictObject({ studentId: F.uuid('записи-заявки') }),
  reads: [GetRequestQuestionnaireUcDef, GetUsersByIdsUcDef, GetCourseUcDef],
  data: v.variant('state', [
    v.object({
      state: v.pipe(v.literal('shown'), v.description('Анкета есть')),
      name: Name,
      courseTitle: CourseTitle,
      completedAt: F.timestamp('завершения анкеты'),
      answers: v.pipe(
        v.array(AnsweredQuestionVo),
        v.description('Ответы по вопросам в порядке анкеты'),
      ),
    }),
    v.object({
      state: v.pipe(
        v.literal('erased'),
        v.description('Анкету заполнил, а ответы стёр'),
      ),
      name: Name,
      courseTitle: CourseTitle,
      erasedAt: F.timestamp('стирания ответов'),
    }),
    v.object({
      state: v.pipe(
        v.literal('none'),
        v.description('Подавший анкету курса не заполнял'),
      ),
      name: Name,
    }),
    v.object({
      state: v.pipe(
        v.literal('closed'),
        v.description('Читать нельзя: заявку решили или она чужая'),
      ),
    }),
  ]),
  actions: {},
  examples: {
    shown: {
      label: 'Анкета заполнена',
      description:
        'Все виды ответа: один выбор, текст, несколько, «Другое» с уточнением; название курса со спецсимволами разметки.',
      params: { studentId: REQUEST },
      data: {
        state: 'shown',
        name: NAME,
        courseTitle: 'Тест. Курс (v2.0) - #1! *важно* _да_ [ссылка]',
        completedAt: COMPLETED_AT,
        answers: ANSWERS,
      },
    },
    long: {
      label: 'Длинный ответ',
      description:
        'Длинный текстовый ответ у предела сообщения мессенджера — проверка лимитов (CH-01); ответ длиннее режет страж с «…». Название курса не прочитано — заголовок без него.',
      params: { studentId: REQUEST },
      data: {
        state: 'shown',
        name: NAME,
        completedAt: COMPLETED_AT,
        answers: [
          {
            question: 'Чего хочешь достичь за курс?',
            choices: [],
            text: 'Сменить профессию и работать в команде над живыми продуктами. '
              .repeat(60)
              .trim(),
          },
        ],
      },
    },
    erased: {
      label: 'Ответы сняты',
      description: 'Анкету заполнил, а потом стёр ответы: строка с днём.',
      params: { studentId: REQUEST },
      data: {
        ...{ state: 'erased', name: NAME, courseTitle: 'Основы разработки' },
        erasedAt: COMPLETED_AT + 2 * DAY,
      },
    },
    none: {
      label: 'Не заполнена',
      description: 'Подавший анкету курса не заполнял или прервал.',
      params: { studentId: REQUEST },
      data: { state: 'none', name: NAME },
    },
    closed: {
      label: 'Не видна',
      description: 'Заявку решили, она чужая или её нет — кому видна анкета.',
      params: { studentId: REQUEST },
      data: { state: 'closed' },
    },
  },
});
