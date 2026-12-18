import { describe, expect, test } from 'bun:test';
import {
  GetGroupInviteUcDef,
  GetStreamUcDef,
  GetStudentProgressUcDef,
  StreamErrors,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { StreamEntryNotice } from '../shared/stream-entry-notice';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
  studentOf,
} from '../streams-world.test-kit';
import { StudentReinstatedNotificationCode } from './student-reinstated.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код уведомления студенту «Возвращён в поток» (событие `reinstated`).
// Название потока, ссылка в группу и ссылка на экран — общая часть уведомлений
// о входе (`StreamEntryNotice`), её ветки — `shared/stream-entry-notice.test.ts`.
// Своё — прогресс из `getStudentProgress` по записи из payload от имени
// студента: число «N из M» — `module` домена, своей арифметики нет (DOM-18);
// нет прогресса или чтение отказало — данные без `progress`: возврат важнее
// счётчика. Получатель — `userId` из payload (Def). Тексты — снимки примеров.

const STREAM = streamId(1);

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
} as const;

const code = new StudentReinstatedNotificationCode();

const percentOf = (completed: number, total: number) => ({
  completed,
  total,
  percent: Math.round((completed / total) * 100),
});

/** Полный выход `getStudentProgress` (требование `ReadStub`); код читает только `module`. */
const calcOf = (completed: number, total: number) => {
  const module = percentOf(completed, total);
  return {
    module,
    projects: percentOf(1, 4),
    awaitsOutcome: false,
    standing: 'on_track' as const,
    card: {
      moduleProgress: module,
      medianTimeMinutes: null,
      stepTimeBands: [],
      hoursSinceLastActivity: 0,
      inactiveDays: 0,
      lagLevel: 'on_track' as const,
      idleFromStudy: false,
      sessions: { count: 0, closed: 0, unclosed: 0 },
    },
    pause: NO_PAUSE,
    tree: { projects: [] },
  };
};

const progressOk = (completed: number, total: number) =>
  ok({
    student: studentOf(CANDIDATE_USER, STREAM),
    progress: calcOf(completed, total),
  });

const stubOf = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1, { status: 'active' })))
    .answer(GetStudentProgressUcDef, progressOk(7, 20))
    .answer(GetGroupInviteUcDef, ok({}));

const URL = 'https://t.me/+schoolStudentsInvite';

describe('studentReinstated — данные', () => {
  test('прогресс «пройдено из» — из getStudentProgress по записи из payload', async () => {
    const stub = stubOf();

    const result = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', progress: { completed: 7, total: 20 } }),
    );
    expect(stub.calls).toContainEqual({
      uc: 'getStudentProgress',
      input: { studentId: CANDIDATE_RECORD },
    });
  });

  test.each([
    ['отказ чтения прогресса', err(StudentErrors.NOT_FOUND.make())],
    [
      'ответ без расчётов (progress нет)',
      ok({ student: studentOf(CANDIDATE_USER, STREAM) }),
    ],
  ] as const)(
    '%s — данные без progress, уведомление доставляется',
    async (_, answer) => {
      const stub = stubOf().answer(GetStudentProgressUcDef, answer);

      const result = await code.load(
        stub.notificationContext({ place: PLACE, payload }),
      );

      expect(result).toStrictEqual(ok({ streamTitle: 'Поток 1' }));
    },
  );
});

describe('studentReinstated — по просьбе', () => {
  test('SC-5 п. 4. payload с onRequest — признак в данных: «ментор принял твою просьбу»', async () => {
    const result = await code.load(
      stubOf().notificationContext({
        place: PLACE,
        payload: { ...payload, onRequest: true },
      }),
    );

    expect(result).toStrictEqual(
      ok({
        onRequest: true,
        streamTitle: 'Поток 1',
        progress: { completed: 7, total: 20 },
      }),
    );
  });
});

describe('studentReinstated — общая часть', () => {
  test('название и ссылка в группу — из StreamEntryNotice, прогресс — рядом', async () => {
    const stub = stubOf().answer(GetGroupInviteUcDef, ok({ inviteUrl: URL }));
    const helper = stubOf().answer(GetGroupInviteUcDef, ok({ inviteUrl: URL }));

    expect(
      await code.load(stub.notificationContext({ place: PLACE, payload })),
    ).toStrictEqual(
      ok({
        ...(await StreamEntryNotice.data(helper.read, payload)),
        progress: { completed: 7, total: 20 },
      }),
    );
  });

  test('отказ чтения потока — уведомление уходит без названия, прогресс остаётся', async () => {
    const stub = stubOf().answer(
      GetStreamUcDef,
      err(StreamErrors.NOT_FOUND.make({ streamId: STREAM })),
    );

    expect(
      await code.load(stub.notificationContext({ place: PLACE, payload })),
    ).toStrictEqual(ok({ progress: { completed: 7, total: 20 } }));
  });

  test('ссылки — из StreamEntryNotice по payload', () => {
    expect(code.links(undefined, payload)).toEqual(
      StreamEntryNotice.links(payload),
    );
  });
});
