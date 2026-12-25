import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  ListStreamMentorsUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { NotificationDef } from 'dmg-ui';
import * as v from 'valibot';
import { ProfileScreenDef } from '../../profile/view-profile/profile.screen';
import {
  INACTIVITY_EXAMPLE,
  LONG_STREAM_TITLE,
  LONG_STUDENT_NAME,
  StreamTitle,
  StudentName,
} from './inactivity-data';
import { NOTICE_EXAMPLE_IDS } from './notice-example-ids';
import {
  SchoolDayField as Day,
  RecipientDayField as RecipientDay,
} from './school-day-data';

/**
 * Тексты сообщения ментору о паузе (SC-6). Подстановки заполняет
 * представление канала: `{name}` — имя или «Студент», `{stream}` — « «название»»
 * или пусто; день в конце фразы — с её точкой («23 дек.», «27 мая.»), внутри
 * фразы — как есть. Совет со 2-й паузы — `IDLE_MENTOR_ADVICE`.
 */
export const PAUSE_REPORTED_TEXTS = {
  paused: '⏸ {name} на паузе в потоке{stream} по {date}',
  again:
    '⏸ {name} снова на паузе в потоке{stream} — по {date}; прошлая была по {was}',
  extended:
    '⏸ {name}: пауза в потоке{stream} продлена — была по {was}, стала по {date}',
  changed:
    '⏸ {name}: пауза в потоке{stream} изменена — была по {was}, стала по {date}',
  calm: 'Решать ничего не нужно.',
  caseDue: 'Если после паузы учёба так и будет стоять, {date} придёт задача.',
  /** Время без занятий уже дошло до срока: в день задачи ментору придёт сообщение о записи, а не задача. */
  caseDueWarned:
    'Если после паузы учёба так и будет стоять, {date} придёт сообщение, а {recordDate} запишем «перестал учиться».',
  idleClosed: 'Задача «не занимается» закрыта: студент на паузе.',
  record: 'Запись «перестал учиться» была на {was}; студент на паузе по {date}',
  recordNext:
    'Если и после паузы учёба будет стоять — {date} придёт сообщение, а {recordDate} запишем.',
} as const;

/** Целое от нуля. */
const Count = (what: string) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.description(what));

/** Payload примеров: по нему код уведомления строит переход (D-UI-183). */
const PAYLOAD = {
  studentId: NOTICE_EXAMPLE_IDS.student,
  userId: NOTICE_EXAMPLE_IDS.user,
  streamId: NOTICE_EXAMPLE_IDS.stream,
  lastDay: '2026-12-23',
  told: 'first',
  number: 1,
  extensions: 0,
};

/** Имя и поток примеров. */
const NAMED = {
  studentName: INACTIVITY_EXAMPLE.studentName,
  streamTitle: INACTIVITY_EXAMPLE.streamTitle,
};

/**
 * Ментор потока узнаёт, что студент взял паузу, которая заходит за день его
 * задачи «не занимается», или сдвинул сообщённый ему конец (правило — у домена,
 * событие `pauseReported`). Получатели — `ListStreamMentorsUcDef`; имя,
 * поток и простой читаются от имени ментора. Ссылка — профиль студента:
 * связаться с ним. Места сторис нет — `shared/`.
 */
export const PauseReportedNotificationDef = NotificationDef.define({
  name: 'pauseReported',
  label: 'Студент на паузе',
  description:
    'Ментору потока сообщают, что студент на паузе — по какой день, — или что сообщённый конец паузы сдвинулся («продлена» / «изменена», было → стало), или что он снова на паузе после прошлой в том же простое. Со 2-й паузы в потоке и со 2-го продления — совет связаться вместо «решать ничего не нужно». Когда придёт задача, если не вернётся; закрыта ли его задача «не занимается»; как сдвинулась обещанная запись «перестал учиться»; паузы в потоке. Даты и счёт из чтения — только пока пауза та же. Ссылка «👤 Профиль» студента.',
  event: StudentEvents.pauseReported,
  recipients: {
    from: 'query',
    uc: ListStreamMentorsUcDef,
    input: { streamId: 'streamId' },
    fields: ['mentorId'],
  },
  reads: [GetUsersByIdsUcDef, GetStreamUcDef, GetStudentIdleUcDef],
  data: v.object({
    studentName: StudentName,
    streamTitle: v.optional(StreamTitle),
    kind: v.pipe(
      v.picklist(['paused', 'again', 'extended', 'changed']),
      v.description(
        'Первая строка: на паузе; снова на паузе после прошлой в этом простое; сообщённый конец сдвинут позже (продлена) или раньше (изменена)',
      ),
    ),
    lastDay: Day('Последний день паузы'),
    wasDay: v.optional(
      Day(
        'Прежний день: сообщённый ментору конец (продлена, изменена) или последний день прошлой паузы (снова на паузе)',
      ),
    ),
    advice: v.pipe(
      v.boolean(),
      v.description(
        'Совет связаться вместо «решать ничего не нужно»: 2-я пауза в потоке или 2-е продление',
      ),
    ),
    caseDay: v.optional(
      RecipientDay(
        'Когда придёт задача «не занимается», если учёба так и будет стоять',
      ),
    ),
    idleClosed: v.optional(
      v.pipe(
        v.literal(true),
        v.description('Задача «не занимается» ждала — пауза её закрыла'),
      ),
    ),
    recordDay: v.optional(
      RecipientDay(
        'Запись «перестал учиться», если и после паузы учёба будет стоять; есть — время без занятий уже дошло до срока (студента в этот простой предупреждали или срок вышел до паузы): в `caseDay` ментору придёт сообщение о записи, а не задача',
      ),
    ),
    record: v.optional(
      v.pipe(
        v.object({
          wasDay: RecipientDay(
            'Запись «перестал учиться», обещанная ментору до паузы',
          ),
        }),
        v.description(
          'Ментора предупреждали о записи «перестал учиться» — было → стало',
        ),
      ),
    ),
    pauses: v.optional(
      v.pipe(
        v.object({
          count: Count('Пауз в потоке'),
          days: Count('Дней пауз в потоке, идущая — целиком'),
          term: Count('Сколько дней пауз можно за поток'),
        }),
        v.description(
          'Строка «⏸ Паузы в потоке»: при сдвиге сообщённого конца и со 2-й паузы',
        ),
      ),
    ),
  }),
  links: () => [{ screen: ProfileScreenDef, label: '👤 Профиль' }],
  examples: {
    paused: {
      label: 'На паузе',
      description:
        'Первая пауза заходит за день задачи ментору: по какой день, решать не нужно, когда придёт задача.',
      payload: PAYLOAD,
      data: {
        ...NAMED,
        kind: 'paused',
        lastDay: '2026-12-23',
        advice: false,
        caseDay: '2026-12-26',
      },
    },
    extended: {
      label: 'Продлена',
      description: 'Ментору уже сообщали: была по — стала по, паузы в потоке.',
      payload: {
        ...PAYLOAD,
        lastDay: '2026-12-30',
        told: 'moved',
        toldLastDay: '2026-12-23',
        extensions: 1,
      },
      data: {
        ...NAMED,
        kind: 'extended',
        lastDay: '2026-12-30',
        wasDay: '2026-12-23',
        advice: false,
        caseDay: '2027-01-02',
        pauses: { count: 1, days: 14, term: 30 },
      },
    },
    extendedAdvice: {
      label: 'Продлена второй раз',
      description:
        'Повторное продление: вместо «решать не нужно» — совет связаться.',
      payload: {
        ...PAYLOAD,
        lastDay: '2027-01-06',
        told: 'moved',
        toldLastDay: '2026-12-30',
        extensions: 2,
      },
      data: {
        ...NAMED,
        kind: 'extended',
        lastDay: '2027-01-06',
        wasDay: '2026-12-30',
        advice: true,
        caseDay: '2027-01-09',
        pauses: { count: 1, days: 21, term: 30 },
      },
    },
    changed: {
      label: 'Изменена',
      description:
        'Сообщённый конец сдвинулся раньше (продление после занятия сроком от сегодня): «изменена».',
      payload: {
        ...PAYLOAD,
        lastDay: '2026-12-26',
        told: 'moved',
        toldLastDay: '2026-12-30',
        extensions: 1,
      },
      data: {
        ...NAMED,
        kind: 'changed',
        lastDay: '2026-12-26',
        wasDay: '2026-12-30',
        advice: false,
        caseDay: '2026-12-29',
        pauses: { count: 1, days: 10, term: 30 },
      },
    },
    secondPause: {
      label: 'Вторая пауза, задача закрыта',
      description:
        'Вторая пауза в потоке после задачи «не занимается»: совет связаться, задача закрыта, паузы в потоке.',
      payload: {
        ...PAYLOAD,
        lastDay: '2027-01-27',
        number: 2,
        idleNoticedAt: Date.UTC(2027, 0, 10, 19),
      },
      data: {
        ...NAMED,
        kind: 'paused',
        lastDay: '2027-01-27',
        advice: true,
        caseDay: '2027-01-30',
        idleClosed: true,
        pauses: { count: 2, days: 21, term: 30 },
      },
    },
    again: {
      label: 'Снова на паузе',
      description:
        'Новая пауза в том же простое: «снова на паузе», прошлая — по какой день; день прошлой без точки сокращения.',
      payload: {
        ...PAYLOAD,
        lastDay: '2027-06-10',
        number: 2,
        previousLastDay: '2027-05-20',
      },
      data: {
        ...NAMED,
        kind: 'again',
        lastDay: '2027-06-10',
        wasDay: '2027-05-20',
        advice: true,
        caseDay: '2027-06-13',
        pauses: { count: 2, days: 21, term: 30 },
      },
    },
    record: {
      label: 'Запись сдвинулась',
      description:
        'Ментора предупреждали о записи «перестал учиться»: была на — студент на паузе — запишем после неё; дни без точки сокращения — внутри фразы и в её конце.',
      payload: {
        ...PAYLOAD,
        lastDay: '2027-05-21',
        recordWasAt: Date.UTC(2027, 4, 14, 19),
      },
      data: {
        ...NAMED,
        kind: 'paused',
        lastDay: '2027-05-21',
        advice: false,
        caseDay: '2027-05-24',
        recordDay: '2027-05-26',
        record: { wasDay: '2027-05-15' },
      },
    },
    warned: {
      label: 'Предупреждали, о записи ментору не сообщали',
      description:
        'Студента в этот простой предупреждали (время без занятий уже дошло до срока), ментору о записи не сообщали: вместо «придёт задача» — когда придёт сообщение и когда запишем «перестал учиться»; дни без точки сокращения.',
      payload: { ...PAYLOAD, lastDay: '2027-05-21' },
      data: {
        ...NAMED,
        kind: 'paused',
        lastDay: '2027-05-21',
        advice: false,
        caseDay: '2027-05-24',
        recordDay: '2027-05-26',
      },
    },
    stale: {
      label: 'Без имени, пауза уже другая',
      description:
        'Профиля нет — «Студент»; к доставке пауза изменилась — без дат и счёта из чтения; день без точки сокращения.',
      payload: {
        ...PAYLOAD,
        lastDay: '2027-05-27',
        idleNoticedAt: Date.UTC(2027, 4, 15, 19),
        recordWasAt: Date.UTC(2027, 4, 19, 19),
      },
      data: {
        streamTitle: INACTIVITY_EXAMPLE.streamTitle,
        kind: 'paused',
        lastDay: '2027-05-27',
        advice: false,
        idleClosed: true,
        record: { wasDay: '2027-05-20' },
      },
    },
    long: {
      label: 'Длинное название и имя',
      description:
        'Длинное название потока, длинное имя и все строки — проверка лимитов сообщения.',
      payload: { ...PAYLOAD, number: 2, previousLastDay: '2026-12-23' },
      data: {
        studentName: LONG_STUDENT_NAME,
        streamTitle: LONG_STREAM_TITLE,
        kind: 'again',
        lastDay: '2027-01-27',
        wasDay: '2026-12-23',
        advice: true,
        caseDay: '2027-01-30',
        idleClosed: true,
        recordDay: '2027-02-03',
        record: { wasDay: '2027-01-12' },
        pauses: { count: 2, days: 21, term: 30 },
      },
    },
  },
});
