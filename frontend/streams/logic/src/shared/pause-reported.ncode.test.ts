import { describe, expect, test } from 'bun:test';
import {
  GetStreamUcDef,
  GetStudentIdleUcDef,
  type PauseState,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import {
  OpenSchoolUiSetDef,
  PauseReportedNotificationDef,
  ProfileScreenDef,
} from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { NotificationRecipients, ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_NAME,
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  candidateProfile,
  MENTOR,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { PauseReportedNotificationCode } from './pause-reported.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код сообщения ментору о паузе (событие `pauseReported`): вид первой строки —
// по `told` и прошлой паузе простоя (`moved` — продлена или изменена по
// сдвигу сообщённого дня), совет связаться — со 2-й паузы или 2-го
// продления, «задача закрыта» и прежняя дата записи — из payload. Даты и счёт
// из `getStudentIdle` (от имени ментора) — только пока пауза та же:
// студент успел позаниматься или продлить — их нет; «запишем» (`recordDay`)
// — если сообщение о записи падает на день задачи. Моменты — днём получателя
// (место мира — `Asia/Oral`, UTC+5). Имя и поток не
// прочитались — полей нет. Тексты — снимки примеров.

const STREAM = streamId(1);
const OTHER_MENTOR = '00000000-0000-4000-8000-0000000a0902';

const DAY = 86_400_000;
/** Обход 00:00 по Уральску 26 дек. — задача ментору, если не вернётся. */
const CASE_AT = Date.UTC(2026, 11, 25, 19);
/** Запись «перестал учиться» после паузы, срок ещё не вышел — 6 янв. */
const RECORD_AT = Date.UTC(2027, 0, 5, 19);
/** Запись, обещанная ментору до паузы, — 21 дек. */
const RECORD_WAS_AT = Date.UTC(2026, 11, 20, 19);

type Payload = {
  readonly studentId: string;
  readonly userId: string;
  readonly streamId: string;
  readonly lastDay: string;
  readonly told: 'first' | 'moved';
  readonly toldLastDay?: string;
  readonly number: number;
  readonly extensions: number;
  readonly previousLastDay?: string;
  readonly idleNoticedAt?: number;
  readonly recordWasAt?: number;
};

const payload: Payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  lastDay: '2026-12-23',
  told: 'first',
  number: 1,
  extensions: 0,
};

/** Пауза идёт по `lastDay`: первая в потоке, 7 дн. из 30. */
const pauseOf = (lastDay = '2026-12-23'): PauseState => ({
  ...NO_PAUSE,
  current: {
    lastDay,
    until: Date.UTC(2026, 11, 23, 19),
    number: 1,
    extensions: 0,
  },
  count: 1,
  days: 7,
  leftDays: 23,
  offer: 'extend',
});

/**
 * Прогноз цепочки на паузе — как его даёт домен: взятие паузы снимает
 * цепочку, `warned` всегда `false`. Срок вышел до паузы (`due`) —
 * предупреждение в обход конца паузы, сообщение ментору о записи — в день его
 * задачи (`mentorAt` = `CASE_AT`), запись 28 дек.; не вышел — всё позже.
 */
const lapseOf = (due: boolean) =>
  due
    ? {
        warnAt: CASE_AT - 2 * DAY,
        warned: false,
        mentorAt: CASE_AT,
        recordAt: CASE_AT + 2 * DAY,
      }
    : {
        warnAt: RECORD_AT - 4 * DAY,
        warned: false,
        mentorAt: RECORD_AT - 2 * DAY,
        recordAt: RECORD_AT,
      };

/** Ответ `getStudentIdle` от имени ментора: на паузе, прогноз «как если бы не вернулся». */
const idleOf = (pause: PauseState = pauseOf(), due = false) => ({
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  days: 3,
  stalled: false,
  idle: false,
  progress: { completed: 3, total: 12 },
  lapse: lapseOf(due),
  mentorLearnsAt: CASE_AT,
  pause,
});

const code = new PauseReportedNotificationCode();

const stubOf = (idle = idleOf()) =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1, { title: 'Поток 1' })))
    .answer(GetUsersByIdsUcDef, usersFound(candidateProfile()))
    .answer(GetStudentIdleUcDef, ok(idle));

const load = (extra: Partial<Payload> = {}, stub = stubOf()) =>
  code.load(
    stub.notificationContext({
      place: PLACE,
      payload: { ...payload, ...extra },
    }),
  );

const dataOf = async (extra: Partial<Payload> = {}, stub = stubOf()) => {
  const loaded = await load(extra, stub);
  if (!loaded.ok) throw new Error('уведомление отказало');
  return loaded.value;
};

describe('pauseReported — вид и совет', () => {
  test('первое сообщение: на паузе, имя и поток от имени ментора, решать не нужно, когда придёт задача — днём получателя; ссылка — профиль студента', async () => {
    const stub = stubOf();

    expect(await load({}, stub)).toEqual(
      ok({
        studentName: CANDIDATE_NAME,
        streamTitle: 'Поток 1',
        kind: 'paused',
        lastDay: '2026-12-23',
        advice: false,
        caseDay: '2026-12-26',
      }),
    );
    expect(stub.calls).toContainEqual({
      uc: 'getStudentIdle',
      input: { streamId: STREAM, studentId: CANDIDATE_RECORD },
    });
    expect(code.links(undefined, payload)).toEqual([
      ProfileScreenDef.at({ userId: CANDIDATE_USER }),
    ]);
  });

  test.each([
    { when: 'первое, прошлой паузы нет', extra: {}, kind: 'paused' },
    {
      when: 'первое, прошлая пауза в простое',
      extra: { previousLastDay: '2026-12-10' },
      kind: 'again',
      wasDay: '2026-12-10',
    },
    {
      when: 'сдвиг позже',
      extra: { told: 'moved', toldLastDay: '2026-12-20' },
      kind: 'extended',
      wasDay: '2026-12-20',
    },
    {
      when: 'сдвиг раньше',
      extra: { told: 'moved', toldLastDay: '2026-12-30' },
      kind: 'changed',
      wasDay: '2026-12-30',
    },
    {
      when: 'сдвиг при прошлой паузе — вид сдвига',
      extra: {
        told: 'moved',
        toldLastDay: '2026-12-20',
        previousLastDay: '2026-12-10',
      },
      kind: 'extended',
      wasDay: '2026-12-20',
    },
  ] as const)('$when — вид $kind', async ({ extra, kind, ...was }) => {
    const data = await dataOf(extra);

    expect(data.kind).toBe(kind);
    expect(data.wasDay).toBe('wasDay' in was ? was.wasDay : undefined);
  });

  test.each([
    { number: 1, extensions: 1, advice: false },
    { number: 2, extensions: 0, advice: true },
    { number: 1, extensions: 2, advice: true },
  ])(
    'пауза $number, продлений $extensions — совет связаться: $advice',
    async ({ number, extensions, advice }) => {
      expect((await dataOf({ number, extensions })).advice).toBe(advice);
    },
  );

  test('задача «не занимается» ждала — «закрыто»; ментору сообщали о записи — была днём получателя, а когда запишем — recordDay', async () => {
    const data = await dataOf(
      {
        idleNoticedAt: RECORD_WAS_AT - DAY,
        recordWasAt: RECORD_WAS_AT,
      },
      stubOf(idleOf(pauseOf(), true)),
    );

    expect(data.idleClosed).toBe(true);
    expect(data.record).toEqual({ wasDay: '2026-12-21' });
    expect(data.recordDay).toBe('2026-12-28');
  });

  // П4: сообщение ментору о записи по прогнозу падает на день его задачи
  // (`lapse.mentorAt` = `mentorLearnsAt`) — в этот день придёт сообщение, а не
  // задача, и `recordDay` — когда запишем; позже — придёт задача, `recordDay` нет.
  test.each([
    {
      when: 'срок вышел до паузы — сообщение о записи в день задачи',
      due: true,
      recordDay: '2026-12-28',
    },
    {
      when: 'срок не вышел — сообщение о записи позже дня задачи',
      due: false,
      recordDay: undefined,
    },
  ])('$when — recordDay: $recordDay', async ({ due, recordDay }) => {
    const data = await dataOf({}, stubOf(idleOf(pauseOf(), due)));

    expect(data.recordDay).toBe(recordDay);
    expect(data.caseDay).toBe('2026-12-26');
  });
});

// Дни — по месту получателя (D-UI-202), как «📅» на задаче «Учёба стоит»
// (SC-16 шаг 4); у ментора западнее школы (Москва, UTC+3) обходы 00:00 школы
// приходятся на вечер предыдущего дня.
describe('pauseReported — место получателя', () => {
  test('ментор западнее школы — день задачи, записи и прежней записи его днём', async () => {
    const stub = stubOf(idleOf(pauseOf(), true));
    const loaded = await code.load(
      stub.notificationContext({
        place: { locale: 'ru-RU', timeZone: 'Europe/Moscow' },
        payload: {
          ...payload,
          idleNoticedAt: RECORD_WAS_AT - DAY,
          recordWasAt: RECORD_WAS_AT,
        },
      }),
    );
    const data = loaded.ok ? loaded.value : undefined;

    expect(data?.caseDay).toBe('2026-12-25');
    expect(data?.recordDay).toBe('2026-12-27');
    expect(data?.record).toEqual({ wasDay: '2026-12-20' });
  });
});

describe('pauseReported — паузы в потоке', () => {
  test.each([
    { when: 'первая пауза, первое сообщение', extra: {}, shown: false },
    { when: 'сдвиг сообщённого дня', extra: { told: 'moved' }, shown: true },
    { when: 'вторая пауза', extra: { number: 2 }, shown: true },
  ] as const)('$when — строка пауз: $shown', async ({ extra, shown }) => {
    const data = await dataOf(extra);

    expect(data.pauses).toEqual(
      shown ? { count: 1, days: 7, term: 30 } : undefined,
    );
  });
});

describe('pauseReported — чтение при доставке', () => {
  test.each([
    {
      when: 'студент уже продлил — пауза другая',
      stub: () => stubOf(idleOf(pauseOf('2026-12-30'), true)),
    },
    {
      when: 'студент позанимался — паузы нет',
      stub: () => stubOf(idleOf({ ...pauseOf(), current: undefined }, true)),
    },
    {
      when: 'отказ чтения простоя',
      stub: () =>
        stubOf().answer(
          GetStudentIdleUcDef,
          err(StudentErrors.NOT_FOUND.make()),
        ),
    },
  ])(
    '$when — без «придёт задача», «придёт сообщение», «запишем» (recordDay) и строки пауз; было из payload — есть',
    async ({ stub }) => {
      const data = await dataOf(
        {
          told: 'moved',
          toldLastDay: '2026-12-20',
          recordWasAt: RECORD_WAS_AT,
        },
        stub(),
      );

      expect(data).not.toHaveProperty('caseDay');
      expect(data).not.toHaveProperty('recordDay');
      expect(data).not.toHaveProperty('pauses');
      expect(data.record).toEqual({ wasDay: '2026-12-21' });
      expect(data.kind).toBe('extended');
    },
  );

  test.each([
    { when: 'профиля нет', answer: usersFound() },
    {
      when: 'отказ чтения профилей',
      answer: err(CoreErrors.SERVER_INTERNAL.make()),
    },
  ])('$when — без имени, сообщение уходит', async ({ answer }) => {
    const data = await dataOf({}, stubOf().answer(GetUsersByIdsUcDef, answer));

    expect(data).not.toHaveProperty('studentName');
    expect(data.streamTitle).toBe('Поток 1');
  });

  test('отказ чтения потока — без названия', async () => {
    const data = await dataOf(
      {},
      stubOf().answer(GetStreamUcDef, err(CoreErrors.SERVER_INTERNAL.make())),
    );

    expect(data).not.toHaveProperty('streamTitle');
    expect(data.studentName).toBe(CANDIDATE_NAME);
  });
});

describe('pauseReported — получатели', () => {
  const recipients = new NotificationRecipients({
    set: OpenSchoolUiSetDef,
    answer: ({ input }) =>
      ok([{ mentorId: input.streamId === STREAM ? MENTOR : OTHER_MENTOR }]),
  });

  test('ментор потока записи получает; ментор другого потока и сам студент — нет', async () => {
    const result = await recipients.of(PauseReportedNotificationDef, payload);

    expect(result).toStrictEqual(ok([MENTOR]));
    expect(recipients.queries).toEqual([
      { uc: 'listStreamMentors', input: { streamId: STREAM } },
    ]);
  });
});
