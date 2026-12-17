import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import { AnsweredQuestionVo } from '@o-scl/domain/questionnaire/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { GetRequestQuestionnaireUcDef } from '@o-scl/domain/wish/contract';
import { F } from 'dmg-core';
import { ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { ENROLLMENT_REQUEST_EXAMPLE } from '../shared/enrollment-request-data';

const { studentId: REQUEST, studentName: NAME } = ENROLLMENT_REQUEST_EXAMPLE;
const COMPLETED_AT = Date.UTC(2026, 11, 16, 9, 35);

/** Имя подавшего; профиля нет или чтение отказало — «Студент». */
const Name = v.pipe(
  v.string(),
  v.description('Имя подавшего; профиля нет — «Студент»'),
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
 * Анкета подавшего заявку в идущий поток: ментор потока читает ответы анкеты
 * курса человека — только чтение, пока заявка ждёт решения. Вход — вариант
 * «📝 Анкета» карточки заявки в «Моих задачах»; «Назад» беседы — к карточке.
 * Ответы и право — `GetRequestQuestionnaireUcDef` (желания), имя — профиль,
 * курс — название. Любой отказ права — одна фраза (`closed`), без причины.
 */
export const RequestQuestionnaireScreenDef = ScreenDef.define({
  name: 'requestQuestionnaire',
  label: '📝 Анкета',
  description:
    'Ответы подавшего заявку на анкету курса по вопросам: курс, имя, когда заполнена; не заполнял — строка об этом; заявку решили или чужая — одна фраза о правиле. Только чтение.',
  hint: 'Прочитай ответы анкеты, прежде чем решать заявку',
  params: v.strictObject({ studentId: F.uuid('записи-заявки') }),
  reads: [GetRequestQuestionnaireUcDef, GetUsersByIdsUcDef, GetCourseUcDef],
  data: v.variant('state', [
    v.object({
      state: v.pipe(v.literal('shown'), v.description('Анкета есть')),
      name: Name,
      courseTitle: v.optional(
        v.pipe(
          v.string(),
          v.description('Название курса анкеты; не прочитано — нет'),
        ),
      ),
      completedAt: F.timestamp('завершения анкеты'),
      answers: v.pipe(
        v.array(AnsweredQuestionVo),
        v.description('Ответы по вопросам в порядке анкеты'),
      ),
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
        v.description('Отказ права: не ментор потока или заявка решена'),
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
    none: {
      label: 'Не заполнена',
      description: 'Подавший анкету курса не заполнял или прервал.',
      params: { studentId: REQUEST },
      data: { state: 'none', name: NAME },
    },
    closed: {
      label: 'Не видна',
      description:
        'Заявку решили, адрес чужой или записи нет — одна фраза о правиле.',
      params: { studentId: REQUEST },
      data: { state: 'closed' },
    },
  },
});
