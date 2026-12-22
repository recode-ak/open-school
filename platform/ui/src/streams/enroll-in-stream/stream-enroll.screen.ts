import {
  EnrollStudentUcDef,
  GetEnrollmentAttemptsUcDef,
  GetStreamUcDef,
  GetStudentInStreamUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import {
  GetTelegramNicksUcDef,
  GetUsersByIdsUcDef,
} from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import {
  COMMUNITY_LINK_LABEL,
  PersonContactExample,
} from '../../profile/shared/person-data';
import { ENROLL_EXAMPLE, StreamEnrollFields } from '../shared/enroll-data';
import {
  ENROLLMENT_REQUEST_EXAMPLE,
  LONG_DECLINE_REASON,
  MARKDOWN_DECLINE_REASON,
} from '../shared/enrollment-request-data';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';
import { StreamEnrolledScreenDef } from './stream-enrolled.screen';

/**
 * Поле слова в форме: тип и проверка — свои (обязательная строка, секрет формы
 * `F.secret`, без отвергающих проверок — D-UI-135); от входа `enrollStudent`
 * приходит только смысл поля — подпись и подсказка (D-UI-151).
 */
const ENROLLMENT_KEY_INPUT = F.secret(
  v.pipe(
    v.string(),
    v.description(
      'Кодовое слово набора: домен сравнивает его строго, без обрезки пробелов и смены регистра',
    ),
  ),
);

/** Данные примеров: набор, слово не нужно, записи нет; примеры меняют нужные поля. */
const OPEN = {
  title: ENROLL_EXAMPLE.title,
  requiresEnrollmentKey: false,
  isEnrolling: true,
  acceptsEntry: true,
  entryByRequest: false,
  enrolledHere: false,
  canApply: true,
  attemptsLeft: 3,
  failedInSeries: false,
} as const;

/** Идущий поток: вход заявкой. */
const RUNNING = {
  ...OPEN,
  isEnrolling: false,
  entryByRequest: true,
} as const;

/** Человек-ментор примеров: имя задано, ник есть; `uuid` — человек, не поток. */
const MENTOR_PERSON = {
  uuid: 'e1a2b3c4-dddd-4a5b-8c6d-7e8f90a1b2d1',
  name: 'Алия Нурланова',
  nick: 'aliya_mentor',
  nameSource: 'given',
} as const;

const MENTOR_EXAMPLE = PersonContactExample.of(MENTOR_PERSON);

/**
 * Запись на поток: поле кодового слова, если оно задано, остаток попыток и
 * подтверждение записи. В идущем потоке запись — заявка, решает ментор.
 * Слово идёт только входом `enrollStudent`:
 * схема поля без отвергающих проверок, у действия нет `confirm` и `row` —
 * поэтому значение не попадает ни в адрес, ни в снимок беседы. Состояние
 * набора, записи в этом потоке и попыток — из ответов `GetStreamUcDef`,
 * `GetStudentInStreamUcDef` и `GetEnrollmentAttemptsUcDef`; ментор для
 * вопросов — `GetUsersByIdsUcDef`, его ник — `GetTelegramNicksUcDef`;
 * экран их не пересчитывает (D-72). Счёт неверных слов ведёт домен: неверное слово —
 * исход `wrong_key`, экран остаётся и перечитывает остаток.
 *
 * @see ../shared/enroll-data.ts
 */
export const StreamEnrollScreenDef = ScreenDef.define({
  name: 'streamEnroll',
  label: '📝 Запись на поток',
  description:
    'Запись на поток: название и состояние набора из `GetStreamUcDef`, своя запись в потоке из `GetStudentInStreamUcDef`, кодовое слово полем и переход к подтверждению записи или заявки. Отказ чтения ника ментора — экран как без ника.',
  hint: 'Записаться на поток: слово от ментора — сообщением',
  params: v.strictObject({
    streamId: F.uuid('потока'),
  }),
  reads: [
    GetStreamUcDef,
    GetStudentInStreamUcDef,
    GetEnrollmentAttemptsUcDef,
    GetUsersByIdsUcDef,
    GetTelegramNicksUcDef,
  ],
  data: v.object(StreamEnrollFields),
  actions: {
    enterKey: {
      label: '🔑 Ввести слово',
      description:
        'Зачисляет на поток с кодовым словом (в идущем потоке подаёт заявку); ответ поля уходит входом `enrollStudent`.',
      hint: 'Отправь слово сообщением — как его выдал ментор',
      uc: EnrollStudentUcDef,
      to: (): readonly AnyScreenDef[] => [StreamEnrolledScreenDef],
      fields: [{ name: 'enrollmentKey', schema: ENROLLMENT_KEY_INPUT }],
    },
    join: {
      label: '📝 Записаться',
      description:
        'Зачисляет на поток без кодового слова (в идущем потоке подаёт заявку).',
      hint: 'Записаться на этот поток',
      uc: EnrollStudentUcDef,
      to: (): readonly AnyScreenDef[] => [StreamEnrolledScreenDef],
    },
    community: {
      label: COMMUNITY_LINK_LABEL,
      description:
        'Ссылка на группу сообщества школы: связь с ментором без ника в Telegram; у ментора с ником кнопки нет.',
      link: 'mentor.communityUrl',
    },
    toStream: {
      label: '📋 К потоку',
      description:
        'Возврат в карточку потока — для входа по ссылке, когда пути назад нет; ушедшему из идущего потока — путь к просьбе вернуться.',
      hint: 'Вернуться к карточке потока',
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
  },
  primary: 'enterKey',
  catches: [{ error: StudentErrors.TOO_MANY_ATTEMPTS, field: 'enrollmentKey' }],
  examples: {
    openKey: {
      label: 'Поток со словом',
      description:
        'Набор идёт, слово задано: вместо кнопки — поле ввода, попыток ещё не было.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: { ...OPEN, requiresEnrollmentKey: true },
    },
    openJoin: {
      label: 'Поток без слова',
      description:
        'Набор идёт, слова нет: запись одной кнопкой — в том числе когда человек учится в другом потоке.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: { ...OPEN },
    },
    withMentor: {
      label: 'Со строкой про ментора',
      description:
        'Набор идёт: внизу строка «Вопросы по записи — ментору» с именем и строкой ника.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: { ...OPEN, mentor: MENTOR_EXAMPLE },
    },
    withMentorNoNick: {
      label: 'Ментор без ника',
      description:
        'У профиля ментора нет ника — под строкой подсказка, кнопка ведёт в сообщество школы.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...OPEN,
        mentor: PersonContactExample.of({
          uuid: MENTOR_PERSON.uuid,
          name: MENTOR_PERSON.name,
          nameSource: 'given',
        }),
      },
    },
    temporary: {
      label: 'Ментор с временным именем',
      description: 'Ментор ещё не указал имя: показано как есть — «Без имени».',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...OPEN,
        mentor: PersonContactExample.of({
          ...MENTOR_PERSON,
          name: 'Алия',
          nameSource: 'default',
        }),
      },
    },
    wrongOnce: {
      label: 'Одна неудача',
      description:
        'Слово введено неверно один раз: экран показывает, сколько попыток осталось.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...OPEN,
        requiresEnrollmentKey: true,
        attemptsLeft: 2,
        failedInSeries: true,
      },
    },
    wrongTwice: {
      label: 'Две неудачи',
      description: 'Вторая неудача: осталась одна попытка.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...OPEN,
        requiresEnrollmentKey: true,
        attemptsLeft: 1,
        failedInSeries: true,
      },
    },
    exhausted: {
      label: 'Запись закрыта',
      description:
        'Три неверных слова: запись закрыта на 15 минут, поле слова отключено с причиной, остаётся возврат к потоку.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...OPEN,
        requiresEnrollmentKey: true,
        attemptsLeft: 0,
        lockedUntil: ENROLL_EXAMPLE.lockedUntil,
      },
    },
    runningKey: {
      label: 'Идущий поток со словом',
      description:
        'Поток уже идёт: запись по заявке, слово спрашивается как в наборе.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: { ...RUNNING, requiresEnrollmentKey: true, mentor: MENTOR_EXAMPLE },
    },
    runningJoin: {
      label: 'Идущий поток без слова',
      description: 'Поток уже идёт, слова нет: «Записаться» подаёт заявку.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: { ...RUNNING, mentor: MENTOR_EXAMPLE },
    },
    requested: {
      label: 'Заявка подана',
      description:
        'Заявка ждёт решения ментора: запись отключена текстом отказа правила.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...RUNNING,
        requiresEnrollmentKey: true,
        canApply: false,
        ownCategory: 'requested',
        mentor: MENTOR_EXAMPLE,
      },
    },
    declined: {
      label: 'Заявка отклонена',
      description:
        'Ментор отклонил прошлую заявку: причина видна, подать заявку заново можно.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...RUNNING,
        requiresEnrollmentKey: true,
        ownCategory: 'declined',
        declineReason: ENROLLMENT_REQUEST_EXAMPLE.reason,
        mentor: MENTOR_EXAMPLE,
      },
    },
    declinedLong: {
      label: 'Отклонена, длинная причина',
      description:
        'Причина отказа предельной длины — проверка лимитов сообщения мессенджера.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...RUNNING,
        ownCategory: 'declined',
        declineReason: LONG_DECLINE_REASON,
        mentor: MENTOR_EXAMPLE,
      },
    },
    declinedMarkdown: {
      label: 'Отклонена, спецсимволы',
      description:
        'Причина со спецсимволами MarkdownV2 — проверка экранирования.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...RUNNING,
        ownCategory: 'declined',
        declineReason: MARKDOWN_DECLINE_REASON,
        mentor: MENTOR_EXAMPLE,
      },
    },
    left: {
      label: 'Выбыл из этого потока',
      description:
        'Человек ушёл из этого идущего потока: кнопок записи нет, текст отказа правила — строкой экрана: попроситься обратно на карточке потока, решит ментор (SC-10).',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...RUNNING,
        canApply: false,
        ownCategory: 'abandoned',
        blockReason: StudentErrors.LEFT_THIS_STREAM.label,
        mentor: MENTOR_EXAMPLE,
      },
    },
    finished: {
      label: 'Завершил этот поток',
      description:
        'Человек уже прошёл этот поток: запись отключена текстом отказа правила, тот же текст — строкой экрана.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...RUNNING,
        canApply: false,
        ownCategory: 'completed',
        blockReason: StudentErrors.FINISHED_THIS_STREAM.label,
      },
    },
    closed: {
      label: 'Вход закрыт',
      description:
        'Поток завершён или в архиве: оба способа записи отключены с причиной, причина — и строкой экрана.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...OPEN,
        requiresEnrollmentKey: true,
        isEnrolling: false,
        acceptsEntry: false,
        blockReason: StudentErrors.ENROLLMENT_CLOSED.label,
      },
    },
    liveEnrollment: {
      label: 'Живая запись в другом потоке',
      description:
        'Человек учится в другом потоке: на экран это не влияет — записаться можно, как при открытом наборе.',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...OPEN,
      },
    },
    enrolledHere: {
      label: 'Записан в этот поток',
      description:
        'Запись этого потока идёт: слово не запрашивается, кнопки записи скрыты, видна только «К потоку».',
      params: { streamId: ENROLL_EXAMPLE.streamId },
      data: {
        ...OPEN,
        requiresEnrollmentKey: true,
        enrolledHere: true,
        canApply: false,
        ownCategory: 'in_progress',
      },
    },
  },
});
