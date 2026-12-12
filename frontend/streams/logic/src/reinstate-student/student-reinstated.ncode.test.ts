import { describe, expect, test } from 'bun:test';
import {
  GetGroupInviteUcDef,
  GetStreamUcDef,
  GetStudentProgressUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { StudyHubScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
  studentOf,
} from '../streams-world.test-kit';
import { StudentReinstatedNotificationCode } from './student-reinstated.ncode';

// Код уведомления студенту «Возвращён в поток» (событие `reinstated`):
// название потока — из `getStream`, прогресс — из `getStudentProgress` по
// записи из payload, оба от имени студента. Число «N из M» — `module` домена,
// своей арифметики нет (DOM-18). Нет прогресса или чтение отказало — данные
// без `progress`: возврат важнее счётчика; нет потока — отказ загрузки.
// Получатель — `userId` из payload (`from: 'payload'` в Def). Ссылка —
// `streamEnrolled` этого потока. Ссылка в группу — `getGroupInvite` от имени
// студента: пусто или отказ — без неё (кнопки нет). Тексты — снимки примеров.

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
      timeCategories: [],
      hoursSinceLastActivity: 0,
      lagLevel: 'on_track' as const,
      hasActivity: true,
      sessions: { count: 0, unclosedPercent: null },
    },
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
  test('название потока и прогресс «пройдено из» — из чтений домена по payload', async () => {
    const stub = stubOf();

    const result = await code.load({ payload, read: stub.read });

    expect(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', progress: { completed: 7, total: 20 } }),
    );
    expect(stub.calls).toContainEqual({
      uc: 'getStream',
      input: { streamId: STREAM },
    });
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

      const result = await code.load({ payload, read: stub.read });

      expect(result).toStrictEqual(ok({ streamTitle: 'Поток 1' }));
    },
  );
});

describe('studentReinstated — ссылка в группу', () => {
  test('getGroupInvite отдал адрес — inviteUrl в данных; чтение пустым входом', async () => {
    const stub = stubOf().answer(GetGroupInviteUcDef, ok({ inviteUrl: URL }));

    const result = await code.load({ payload, read: stub.read });

    expect(result).toStrictEqual(
      ok({
        streamTitle: 'Поток 1',
        progress: { completed: 7, total: 20 },
        inviteUrl: URL,
      }),
    );
    expect(stub.calls).toContainEqual({ uc: 'getGroupInvite', input: {} });
  });

  test('отказ чтения ссылки — данные без inviteUrl, уведомление уходит', async () => {
    const stub = stubOf().answer(
      GetGroupInviteUcDef,
      err(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const result = await code.load({ payload, read: stub.read });

    expect(result).toStrictEqual(
      ok({ streamTitle: 'Поток 1', progress: { completed: 7, total: 20 } }),
    );
  });
});

describe('studentReinstated — ссылка', () => {
  test('одна ссылка — «Моя учёба» с записью этого потока из payload', () => {
    expect(code.links(undefined, payload)).toEqual([
      StudyHubScreenDef.at({ streamId: STREAM }),
    ]);
  });
});
