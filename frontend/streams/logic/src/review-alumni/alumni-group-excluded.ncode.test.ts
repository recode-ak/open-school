import { describe, expect, test } from 'bun:test';
import {
  GetGroupRequestLinkUcDef,
  GetStreamUcDef,
  GetStudentProgressUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { SchoolHubScreenDef } from '@o-scl/ui';
import { CoreErrors, err, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
  studentOf,
} from '../streams-world.test-kit';
import { AlumniGroupExcludedNotificationCode } from './alumni-group-excluded.ncode';

/** Место получателя уведомления (D-UI-202): язык и зона мира тестов. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

// Код сообщения выпускнику, которого убрали при пересмотре выпускников
// (событие `alumniRemoved`; получатели — `listGroupExclusions`, одно сообщение
// на человека — тесты `GroupExclusionsDqs`). От имени получателя: название
// потока (`getStream`), день выпуска — `completedAt` записи из payload
// (`getStudentProgress`, по зоне получателя; без поля — дня нет, а не
// `updatedAt`: после «Убрать» это «сегодня») и ссылка «попроситься обратно»
// (`getGroupRequestLink`). Отказ любого чтения — данные без поля: сообщение
// уходит. Ссылка-адрес — «Школа». Тексты — снимки примеров.

const STREAM = streamId(1);

const payload = {
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
} as const;

const URL = 'https://t.me/+schoolStudentsInvite';

/** 02.06.2026 20:00 UTC — по зоне получателя (UTC+5) уже 03.06.2026. */
const LATE_EVENING = Date.UTC(2026, 5, 2, 20, 0);

const percent = { completed: 20, total: 20, percent: 100 };

/** «Убрать» — сегодня: `updatedAt` записи и запасной момент выпуска домена. */
const DISMISSED_AT = Date.UTC(2026, 11, 19, 9, 0);

/**
 * Полный выход `getStudentProgress` (требование `ReadStub`): запись-выпускник
 * с `completedAt` или без него (старая запись); `graduatedAt` домена у старой
 * записи — `updatedAt`, момент «Убрать».
 */
const progressOf = (completedAt: number | undefined) =>
  ok({
    student: {
      ...studentOf(CANDIDATE_USER, STREAM),
      updatedAt: DISMISSED_AT,
      ...(completedAt === undefined ? {} : { completedAt }),
    },
    progress: {
      module: percent,
      projects: percent,
      awaitsOutcome: false,
      standing: 'on_track' as const,
      card: {
        moduleProgress: percent,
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
      graduatedAt: completedAt ?? DISMISSED_AT,
    },
  });

const stubOf = () =>
  new ReadStub()
    .answer(GetStreamUcDef, ok(streamOf(1, { title: 'Поток 1' })))
    .answer(GetStudentProgressUcDef, progressOf(LATE_EVENING))
    .answer(GetGroupRequestLinkUcDef, ok({ requestUrl: URL }));

const code = new AlumniGroupExcludedNotificationCode();

const load = (stub: ReadStub) =>
  code.load(stub.notificationContext({ place: PLACE, payload }));

describe('alumniGroupExcluded — данные', () => {
  test('поток, день выпуска по зоне получателя и ссылка с заявкой — чтения от имени получателя по payload', async () => {
    const stub = stubOf();

    expect(await load(stub)).toEqual(
      ok({
        streamTitle: 'Поток 1',
        graduatedDay: '2026-06-03',
        requestUrl: URL,
      }),
    );
    expect(stub.calls).toEqual([
      { uc: 'getStream', input: { streamId: STREAM } },
      { uc: 'getStudentProgress', input: { studentId: CANDIDATE_RECORD } },
      { uc: 'getGroupRequestLink', input: {} },
    ]);
  });

  test('ссылки у школы нет — данные без requestUrl: без строки о просьбе и без кнопки', async () => {
    const stub = stubOf().answer(GetGroupRequestLinkUcDef, ok({}));

    expect(await load(stub)).toEqual(
      ok({ streamTitle: 'Поток 1', graduatedDay: '2026-06-03' }),
    );
  });

  test('у записи нет completedAt (старая запись) — данные без graduatedDay: момент «Убрать» не выдаём за выпуск', async () => {
    const stub = stubOf().answer(
      GetStudentProgressUcDef,
      progressOf(undefined),
    );

    expect(await load(stub)).toEqual(
      ok({ streamTitle: 'Поток 1', requestUrl: URL }),
    );
  });

  test('все чтения отказали — пустые данные, а не отказ сообщения', async () => {
    const stub = new ReadStub()
      .answer(GetStreamUcDef, err(CoreErrors.SERVER_INTERNAL.make()))
      .answer(GetStudentProgressUcDef, err(StudentErrors.NOT_FOUND.make()))
      .answer(
        GetGroupRequestLinkUcDef,
        err(
          CoreErrors.ACCESS_DENIED.make({
            rule: 'allowAll',
            denyMessage: 'Нет',
          }),
        ),
      );

    expect(await load(stub)).toEqual(ok({}));
  });
});

describe('alumniGroupExcluded — ссылка', () => {
  test('одна ссылка — хаб школы', () => {
    expect(code.links(undefined, payload)).toEqual([SchoolHubScreenDef.at({})]);
  });
});
