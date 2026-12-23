import { describe, expect, test } from 'bun:test';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { usersFound } from '@o-scl/fe-app/testing';
import { TimeZoneScreenDef } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import type { DataOf } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { SCHOOL_TIME_ZONE } from '../profile-test-set.test-kit';
import {
  OWNER,
  ProfileWorld,
  refuse,
  subjectContext,
} from '../profile-world.test-kit';
import { TimeZoneChoices } from '../time-zone-choices';

// Код экрана «Часовой пояс»: зона человека из его записи (`getUsersByIds`
// по субъекту) и список городов `TimeZoneChoices.rows` — строки выбора с
// отметкой текущей. Зоны нет — в данных только список; зона вне списка
// показывается своим именем, ни одна строка не отмечена. Выбор строки (`pick`)
// и текст с зоной (`write`) зовут `setTimeZone` и остаются на этом экране: он
// перечитывается и показывает новую зону. Неизвестная зона в `write` — замечание
// у поля, человек остаётся на экране, команда не вызвана. Показ номерами,
// ряды кнопок и разбор набранного числа — пакет `dmg-ui` (D-UI-159), тексты —
// снимки примеров. Зоны тестов — без летнего времени: смещение не зависит от
// дня прогона.

type Data = DataOf<typeof TimeZoneScreenDef>;

const trace = requestTrace('r-act');

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    TimeZoneScreenDef.at({}),
    RuntimeKit.options(subjectContext(OWNER)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => screen.view().data as Data;

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

const actionOf = (screen: Opened, name: string) =>
  screen.view().actions.find((action) => action.name === name);

describe('часовой пояс — данные', () => {
  test('неизвестная зона в write: замечание у поля timeZone, человек остаётся на экране, setTimeZone не вызван', async () => {
    const kit = new ProfileWorld().withPerson({ timeZone: 'Asia/Oral' }).kit();
    const screen = await open(kit);

    const outcome = await screen.act({
      action: 'write',
      input: { timeZone: 'Mars/Olympus' },
      revision: 1,
      trace,
    });

    expect(outcome).toMatchObject({
      kind: 'rejected',
      issues: [{ field: 'timeZone' }],
    });
    expect(callsOf(kit, 'setTimeZone')).toEqual([]);
    expect(screen.view().address.screen).toMatch(/\/timeZone$/);
    expect(dataOf(screen).timeZone).toBe('Asia/Oral');
  });

  test('запись читается по субъекту; зона из списка — значение, метка, смещение и отмеченная строка', async () => {
    const kit = new ProfileWorld().withPerson({ timeZone: 'Asia/Oral' }).kit();

    const screen = await open(kit);

    expect(callsOf(kit, 'getUsersByIds').map((call) => call.input)).toEqual([
      { userIds: [OWNER] },
    ]);
    const data = dataOf(screen);
    expect(data).toMatchObject({
      timeZone: 'Asia/Oral',
      zoneLabel: TimeZoneChoices.labelOf('Asia/Oral'),
      zoneOffset: 'UTC+5',
    });
    expect(data.zones.filter((zone) => zone.current)).toEqual([
      expect.objectContaining({ timeZone: 'Asia/Oral' }),
    ]);
  });

  test('список — строки TimeZoneChoices на «сейчас» с текущей зоной', async () => {
    const before = Date.now();
    const screen = await open(
      new ProfileWorld().withPerson({ timeZone: 'Asia/Oral' }).kit(),
    );

    const rows = TimeZoneChoices.rows(before, 'Asia/Oral');
    expect(dataOf(screen).zones).toHaveLength(rows.length);
    expect(dataOf(screen).zones.map((zone) => zone.timeZone)).toEqual(
      rows.map((zone) => zone.timeZone),
    );
    expect(dataOf(screen).zones[0]).toEqual(rows[0]);
  });

  test('зона не задана — своей зоны в данных нет, ни одна строка не отмечена', async () => {
    const screen = await open(new ProfileWorld().kit());

    const data = dataOf(screen);
    expect(Object.keys(data).sort()).toEqual(['school', 'zones']);
    expect(data.zones.some((zone) => zone.current)).toBe(false);
  });

  test('зона школы — из сведений сборки, не первая строка списка: город и смещение, при любой зоне человека', async () => {
    const unset = dataOf(await open(new ProfileWorld().kit()));
    const set = dataOf(
      await open(
        new ProfileWorld().withPerson({ timeZone: 'Europe/Berlin' }).kit(),
      ),
    );

    for (const data of [unset, set]) {
      expect(data.zones[0]?.timeZone).not.toBe(SCHOOL_TIME_ZONE);
      expect(data.school).toEqual({
        city: TimeZoneChoices.labelOf(SCHOOL_TIME_ZONE),
        offset: TimeZoneChoices.offsetOf(SCHOOL_TIME_ZONE, Date.now()),
      });
    }
  });

  test('зона вне списка — метка совпадает с именем зоны, отмеченной строки нет', async () => {
    const kit = new ProfileWorld().withPerson({ timeZone: 'Asia/Dubai' }).kit();

    const data = dataOf(await open(kit));

    expect(data).toMatchObject({
      timeZone: 'Asia/Dubai',
      zoneLabel: 'Asia/Dubai',
      zoneOffset: 'UTC+4',
    });
    expect(data.zones.some((zone) => zone.current)).toBe(false);
  });
});

describe('часовой пояс — отказ экрана', () => {
  test.each([
    ['человека нет', usersFound(), 'USER_NOT_FOUND'],
    [
      'человек недоступен',
      ok({ users: [], unavailable: [OWNER] }),
      'SERVICE_UNAVAILABLE',
    ],
    [
      'чтение отказало',
      refuse(CoreErrors.SERVER_INTERNAL.make()),
      'SERVER_INTERNAL',
    ],
  ] as const)('%s', async (_title, answer, code) => {
    const kit = new ProfileWorld().kit();
    kit.ucs.answer(GetUsersByIdsUcDef, answer);

    const screen = await open(kit);

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code },
    });
  });
});

describe('часовой пояс — действия', () => {
  test('выбор и текст доступны всегда, зона задана или нет', async () => {
    const screen = await open(new ProfileWorld().kit());

    const names = screen.view().actions.map((action) => action.name);

    expect(names).toEqual(expect.arrayContaining(['pick', 'write']));
  });

  test('строки выбора — зоны списка: значение, город, описание, отметка текущей', async () => {
    const screen = await open(
      new ProfileWorld().withPerson({ timeZone: 'Asia/Oral' }).kit(),
    );

    const rows = actionOf(screen, 'pick')?.rows;

    expect(rows).toHaveLength(10);
    expect(rows?.[0]).toMatchObject({
      value: 'Asia/Oral',
      label: 'Уральск',
      chosen: true,
    });
    expect(rows?.[1]).toMatchObject({ value: 'Asia/Aqtau', chosen: false });
    expect(rows?.[0]?.line).toContain('Asia/Oral');
  });

  test('выбор строки — setTimeZone с { timeZone }, экран тот же, «Сейчас» обновлено', async () => {
    const kit = new ProfileWorld().kit();
    const screen = await open(kit);

    const outcome = await screen.act({
      action: 'pick',
      input: { timeZone: 'Asia/Tashkent' },
      revision: 1,
      trace,
    });

    expect(callsOf(kit, 'setTimeZone').map((call) => call.input)).toEqual([
      { timeZone: 'Asia/Tashkent' },
    ]);
    expect(outcome).toMatchObject({ kind: 'stayed' });
    expect(dataOf(screen)).toMatchObject({
      timeZone: 'Asia/Tashkent',
      zoneLabel: 'Ташкент',
    });
    expect(dataOf(screen).zones.find((zone) => zone.current)?.timeZone).toBe(
      'Asia/Tashkent',
    );
  });

  test('текст с зоной IANA — обрезан, setTimeZone с { timeZone }, экран тот же, «Сейчас» обновлено', async () => {
    const kit = new ProfileWorld().kit();
    const screen = await open(kit);

    const outcome = await screen.act({
      action: 'write',
      input: { timeZone: ' Asia/Dubai ' },
      revision: 1,
      trace,
    });

    expect(callsOf(kit, 'setTimeZone').map((call) => call.input)).toEqual([
      { timeZone: 'Asia/Dubai' },
    ]);
    expect(outcome).toMatchObject({ kind: 'stayed' });
    expect(dataOf(screen)).toMatchObject({
      timeZone: 'Asia/Dubai',
      zoneLabel: 'Asia/Dubai',
    });
  });

  test('пустой текст в write — замечание у поля, команда не вызвана', async () => {
    const kit = new ProfileWorld().kit();
    const screen = await open(kit);

    const outcome = await screen.act({
      action: 'write',
      input: { timeZone: '   ' },
      revision: 1,
      trace,
    });

    expect(outcome).toMatchObject({
      kind: 'rejected',
      issues: [{ field: 'timeZone' }],
    });
    expect(callsOf(kit, 'setTimeZone')).toEqual([]);
  });
});
