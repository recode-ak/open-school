import { describe, expect, test } from 'bun:test';
import { EditStreamUcDef, StreamErrors } from '@o-scl/domain/stream/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { StreamIdleTermScreenDef } from '@o-scl/ui';
import { type DomainError, ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  refuse,
  StreamsWorld,
  streamId,
  streamOf,
  subjectContext,
} from '../streams-world.test-kit';

// Экран «✏️ Срок без занятий»: название и действующий срок потока — из ответа
// `getStream` (умолчание знает домен). Новый срок — сообщением (основное
// действие): проверка — схема входа `editStream`, ввод ждёт снова; правка —
// `editStream` со строкой без краёв и версией потока, после — «Изменить
// поток» с заметкой по ответу «изменилось» и дням введённого срока. Поток не
// в работе — ввод отключён с причиной домена; отказ статуса — экран
// перечитан. Своей кнопки «Назад» нет — «Назад» беседы проверяет e2e
// (`streams-lapse.e2e.test.ts`, Л-1).

const trace = requestTrace('r-act');
const STREAM = streamId(1);
const HINT =
  'Такой срок не подходит — напиши число и букву: d — дни, w — недели. Например, 10d — 10 дней, 2w — 2 недели. Можно от 10d до 90d.';

/** Поток мира: идёт, право правки есть, версия 4, срок — 30 или свой. */
const kitOf = (extra: Parameters<typeof streamOf>[1] = {}) =>
  new StreamsWorld()
    .withStream(
      streamOf(1, {
        status: 'active',
        isEnrolling: false,
        canEditDescription: true,
        canEditEnrollment: true,
        version: 4,
        ...extra,
      }),
    )
    .kit();

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    StreamIdleTermScreenDef.at({ streamId: STREAM }),
    RuntimeKit.options(subjectContext(MENTOR)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) =>
  screen.view().data as DataOf<typeof StreamIdleTermScreenDef>;

const actionOf = (screen: Opened, name: string) =>
  screen.view().actions.find((action) => action.name === name);

const editsOf = (kit: RuntimeKit) =>
  kit.ucs.calls
    .filter((call) => call.uc === 'editStream')
    .map((call) => call.input);

const write = (screen: Opened, idleTerm: string) =>
  screen.act({ action: 'write', input: { idleTerm }, revision: 1, trace });

describe('экран «Срок без занятий» — данные и правка', () => {
  test('Э-1. данные — название, действующий срок, признак правки и версия потока', async () => {
    const screen = await open(kitOf({ idleTermDays: 14 }));

    expect(dataOf(screen)).toEqual({
      title: 'Поток 1',
      idleTermDays: 14,
      canEditEnrollment: true,
      version: 4,
    });
    expect(actionOf(screen, 'write')?.availability).toEqual({
      kind: 'available',
    });
  });

  test('Э-1. «14d» — editStream со сроком и версией; переход на «Изменить поток» с заметкой «✅ Срок без занятий: 14 дн.»', async () => {
    const kit = kitOf();
    kit.ucs.answer(EditStreamUcDef, ok({ changed: true }));
    const screen = await open(kit);

    const outcome = await write(screen, '14d');

    expect(editsOf(kit)).toEqual([
      { streamId: STREAM, idleTerm: '14d', expectedVersion: 4 },
    ]);
    expect(outcome).toEqual({
      ...movedTo('streamEdit', { streamId: STREAM }),
      note: '✅ Срок без занятий: 14 дн.',
    });
  });

  test('Э-1. ответ «не изменилось» — заметка «Срок не изменился: 14 дн.»', async () => {
    const kit = kitOf({ idleTermDays: 14 });
    kit.ucs.answer(EditStreamUcDef, ok({ changed: false }));
    const screen = await open(kit);

    const outcome = await write(screen, '14d');

    expect(outcome).toEqual({
      ...movedTo('streamEdit', { streamId: STREAM }),
      note: 'Срок не изменился: 14 дн.',
    });
  });

  test('Э-1. « 4W » — принят без краёв, в заметке дни срока: 28 дн.', async () => {
    const kit = kitOf();
    kit.ucs.answer(EditStreamUcDef, ok({ changed: true }));
    const screen = await open(kit);

    const outcome = await write(screen, ' 4W ');

    expect(editsOf(kit)).toEqual([
      { streamId: STREAM, idleTerm: '4W', expectedVersion: 4 },
    ]);
    expect(outcome).toMatchObject({ note: '✅ Срок без занятий: 28 дн.' });
  });

  test('Э-2. поток не в работе — ввод срока отключён с причиной IDLE_TERM_CLOSED', async () => {
    const screen = await open(
      kitOf({ status: 'completed', canEditEnrollment: false }),
    );

    expect(dataOf(screen).canEditEnrollment).toBe(false);
    expect(actionOf(screen, 'write')?.availability).toEqual({
      kind: 'disabled',
      text: StreamErrors.IDLE_TERM_CLOSED.label,
    });
  });

  test.each(['9d', '91d', '13w', '5', '', '3 недели'])(
    'Э-3. «%s» — замечание у поля с текстом формата, UC не вызван',
    async (text) => {
      const kit = kitOf();
      const screen = await open(kit);

      const outcome = await write(screen, text);

      expect(outcome).toMatchObject({
        kind: 'rejected',
        issues: [{ field: 'idleTerm', text: HINT }],
      });
      expect(editsOf(kit)).toEqual([]);
    },
  );

  test.each<{ error: DomainError }>([
    { error: StreamErrors.IDLE_TERM_CLOSED.make() },
    { error: StreamErrors.ARCHIVED_READONLY.make() },
  ])(
    'Э-4. отказ $error.code перехвачен — экран перечитан',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(EditStreamUcDef, refuse(error));
      const screen = await open(kit);

      const outcome = await write(screen, '14d');

      expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    },
  );
});
