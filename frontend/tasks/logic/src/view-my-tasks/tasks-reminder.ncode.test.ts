import { describe, expect, test } from 'bun:test';
import { ServiceSilent } from '@o-scl/fe-app';
import { MyTasksScreenDef, TaskKindSocketDef } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import type { PlugShowOf, PlugsPort } from 'dmg-ui';
import { ReadStub } from 'dmg-ui/testing';
import { TasksReminderNotificationCode } from './tasks-reminder.ncode';

// Код утренней сводки: строки задач — из показов вкладов по порядку задач события
// (давние первыми), «ждёт N дн.» — календарные дни по зоне получателя от
// `since` вклада; задачи без вклада или «задачи нет» выпадают, не осталось ни
// одной — отказ, сообщения нет. Сборку показа держит пакет.

/** Место получателя: зона школы UTC+5. */
const PLACE = { locale: 'ru-RU', timeZone: 'Asia/Oral' };

/** Часы прогона — 19 дек. 2026, 04:00 UTC (09:00 по школе). */
const NOW = Date.UTC(2026, 11, 19, 4);

const KIND = 'test.case';
const OTHER_KIND = 'test.other';
const NO_PLUG_KIND = 'test.unknown';

const keyOf = (n: number) => `00000000-0000-4000-8000-0000000c000${n}`;

const taskOf = (kind: string, n: number) => ({
  taskId: `00000000-0000-4000-8000-0000000a000${n}`,
  kind,
  key: keyOf(n),
  refs: { caseId: keyOf(n) },
  openedAt: Date.UTC(2026, 11, 10, 9),
});

const payloadOf = (tasks: ReturnType<typeof taskOf>[], total = 7) => ({
  executorId: '00000000-0000-4000-8000-0000000e0001',
  tasks,
  total,
});

type Show = PlugShowOf<typeof TaskKindSocketDef>;

const showOf = (
  kind: string,
  n: number,
  texts: Show['texts'],
  since?: number,
): Show => ({
  plug: 'testCase',
  key: kind,
  texts,
  variants: [],
  given: { refs: { caseId: keyOf(n) } },
  take: since === undefined ? {} : { since },
  data: {},
});

const code = new TasksReminderNotificationCode(() => NOW);

describe('tasksReminder — строки сводки', () => {
  test('Н-1. две задачи → строки по порядку события: notice, без него title; показы в данных, total из события', async () => {
    const first = showOf(KIND, 1, { title: 'Что первое', notice: 'Первое' });
    const second = showOf(OTHER_KIND, 2, { title: 'Что второе' });
    const stub = new ReadStub()
      .answerShow(TaskKindSocketDef, KIND, first)
      .answerShow(TaskKindSocketDef, OTHER_KIND, second);
    const payload = payloadOf([taskOf(KIND, 1), taskOf(OTHER_KIND, 2)]);

    expect(
      await code.load(stub.notificationContext({ place: PLACE, payload })),
    ).toEqual(
      ok({
        rows: [
          { kind: KIND, key: keyOf(1), line: 'Первое' },
          { kind: OTHER_KIND, key: keyOf(2), line: 'Что второе' },
        ],
        cases: [first, second],
        total: 7,
      }),
    );
    expect(stub.shown).toEqual([
      {
        socket: TaskKindSocketDef.name,
        key: KIND,
        given: { refs: { caseId: keyOf(1) } },
      },
      {
        socket: TaskKindSocketDef.name,
        key: OTHER_KIND,
        given: { refs: { caseId: keyOf(2) } },
      },
    ]);
  });

  test('Н-2. since вклада → календарные дни по зоне получателя', async () => {
    // 15 дек. 20:00 UTC — 16 дек. 01:00 по школе: до 19 дек. — 3 дня, не 4.
    const show = showOf(
      KIND,
      1,
      { title: 'Что', notice: 'Строка' },
      Date.UTC(2026, 11, 15, 20),
    );
    const stub = new ReadStub().answerShow(TaskKindSocketDef, KIND, show);
    const payload = payloadOf([taskOf(KIND, 1)]);

    const loaded = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(loaded.ok && loaded.value?.rows).toEqual([
      { kind: KIND, key: keyOf(1), line: 'Строка', waitDays: 3 },
    ]);
  });

  test('Н-2. since сегодняшний по школе → 0 дней', async () => {
    // 18 дек. 20:00 UTC — уже 19 дек. по школе.
    const show = showOf(KIND, 1, { title: 'Что' }, Date.UTC(2026, 11, 18, 20));
    const stub = new ReadStub().answerShow(TaskKindSocketDef, KIND, show);

    const loaded = await code.load(
      stub.notificationContext({
        place: PLACE,
        payload: payloadOf([taskOf(KIND, 1)]),
      }),
    );

    expect(loaded.ok && loaded.value?.rows[0]?.waitDays).toBe(0);
  });

  test('Н-3. вклад ответил «задачи нет» и вида нет среди вкладов → строк нет, остальные по порядку', async () => {
    const kept = showOf(KIND, 3, { title: 'Осталось' });
    const stub = new ReadStub()
      .answerShow(TaskKindSocketDef, OTHER_KIND, undefined)
      .answerShow(TaskKindSocketDef, KIND, kept);
    const payload = payloadOf([
      taskOf(OTHER_KIND, 1),
      taskOf(NO_PLUG_KIND, 2),
      taskOf(KIND, 3),
    ]);

    const loaded = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(loaded.ok && loaded.value).toEqual({
      rows: [{ kind: KIND, key: keyOf(3), line: 'Осталось' }],
      cases: [kept],
      total: 7,
    });
    expect(stub.shown.map((s) => s.key)).toEqual([OTHER_KIND, KIND]);
  });

  test('Н-4. ни одной строки не осталось → сводка не нужна: пустой не уходит', async () => {
    const stub = new ReadStub().answerShow(TaskKindSocketDef, KIND, undefined);
    const payload = payloadOf([taskOf(KIND, 1), taskOf(NO_PLUG_KIND, 2)]);

    const loaded = await code.load(
      stub.notificationContext({ place: PLACE, payload }),
    );

    expect(loaded).toEqual(ok(undefined));
  });
});

describe('tasksReminder — вклад бросил', () => {
  /** Вклады стаба, но вид `kind` бросает `fault`. */
  const throwing = (
    stub: ReadStub,
    kind: string,
    fault: unknown,
  ): PlugsPort => ({
    keys: () => [KIND, OTHER_KIND],
    show: async (socket, key, given) => {
      if (key === kind) throw fault;
      return stub.plugs.show(socket, key, given);
    },
  });
  const silent = ServiceSilent.faultOf(
    CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' }),
    'testCase: отказ чтения',
  );

  test('Н-6. сервис молчит → строка задачи без слов о ней, прочие — как обычно', async () => {
    const kept = showOf(KIND, 2, { title: 'Осталось' });
    const stub = new ReadStub().answerShow(TaskKindSocketDef, KIND, kept);
    const payload = payloadOf([taskOf(OTHER_KIND, 1), taskOf(KIND, 2)]);

    expect(
      await code.load({
        ...stub.notificationContext({ place: PLACE, payload }),
        plugs: throwing(stub, OTHER_KIND, silent),
      }),
    ).toEqual(
      ok({
        rows: [
          { kind: OTHER_KIND, key: keyOf(1) },
          { kind: KIND, key: keyOf(2), line: 'Осталось' },
        ],
        cases: [kept],
        total: 7,
      }),
    );
  });

  test('Н-6. прочий бросок вклада — наружу', async () => {
    const stub = new ReadStub();
    const fault = new Error('дефект вклада');
    const payload = payloadOf([taskOf(KIND, 1)]);

    await expect(
      code.load({
        ...stub.notificationContext({ place: PLACE, payload }),
        plugs: throwing(stub, KIND, fault),
      }),
    ).rejects.toBe(fault);
  });
});

describe('tasksReminder — ссылка «📋 Мои задачи»', () => {
  const row = (n: number) => ({ kind: KIND, key: keyOf(n), line: 'Строка' });
  test('Н-5. одна строка → «Мои задачи» на этой задаче', () => {
    expect(code.links({ rows: [row(2)], cases: [], total: 2 })).toEqual([
      MyTasksScreenDef.at({ kind: KIND, key: keyOf(2) }),
    ]);
  });

  test('Н-5. несколько строк → «Мои задачи» списком', () => {
    expect(code.links({ rows: [row(1), row(2)], cases: [], total: 2 })).toEqual(
      [MyTasksScreenDef.at({})],
    );
  });
});
