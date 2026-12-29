import { describe, expect, test } from 'bun:test';
import { ListOwnStudentsUcDef } from '@o-scl/domain/stream/contract';
import { ListMyTasksUcDef } from '@o-scl/domain/task/contract';
import { USER_NAME_DEFAULT } from '@o-scl/domain/user/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { HomeMenuScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  HomeWorld,
  type PersonSeed,
  personOf,
  refuse,
  subjectContext,
} from '../home-world.test-kit';

// Код экрана «Главное меню»: шесть дверей. «Школа», «Курсы» и
// «Профиль» — всем; «Моя учёба» — по данным: у человека есть записи студента
// (`listOwnStudents`, отказ чтения скрывает только её); «На мне» — по
// данным: решения человека ждут задачи (`listMyTasks`, число — в данных, отказ
// чтения скрывает только её); «Менторинг» — по
// субъекту: ментор школы или модератор (показ, не защита — защита в UC, D-UI-29).
// Кнопка «❓ Помощь» — у вида канала (справка беседы пакета), коду её нет.
// Имя временное (`nameSource: 'default'`) — имя в данных пустое и стоит признак
// `nameMissing`. Субъекта нет — состав гостя, имя пустое, броска нет.

const trace = requestTrace('r-act');

type Data = Record<'name', string> &
  Record<'hasStudy' | 'hasTasks' | 'nameMissing', boolean>;

type Person = PersonSeed | undefined;

const open = (kit: RuntimeKit, person: Person) =>
  kit.runtime.open(
    HomeMenuScreenDef.at({}),
    RuntimeKit.options(
      subjectContext(person === undefined ? undefined : personOf(person)),
    ),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => screen.view().data as Data;

const doorsOf = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const act = (screen: Opened, action: string) =>
  screen.act({ action, revision: 1, trace });

describe('главное меню — состав дверей по человеку', () => {
  test.each([
    ['гость', {}, false, ['school', 'courses', 'profile']],
    [
      'студент (запись есть)',
      {},
      true,
      ['school', 'courses', 'study', 'profile'],
    ],
    [
      'ментор школы',
      { mentor: true },
      false,
      ['school', 'courses', 'mentoring', 'profile'],
    ],
    [
      'модератор',
      { moderator: true },
      false,
      ['school', 'courses', 'mentoring', 'profile'],
    ],
  ] as const)('%s — состав дверей', async (_title, person, studies, doors) => {
    const kit = (studies ? new HomeWorld().withStudy() : new HomeWorld()).kit();

    const screen = await open(kit, person);

    expect(screen.view().status).toBe('ready');
    expect(doorsOf(screen)).toEqual([...doors]);
  });

  test('человека нет (субъект не определён) — состав гостя, имя пустое, без отказа', async () => {
    const screen = await open(new HomeWorld().kit(), undefined);

    expect(screen.view().status).toBe('ready');
    expect(doorsOf(screen)).toEqual(['school', 'courses', 'profile']);
    expect(dataOf(screen)).toEqual({
      name: '',
      hasStudy: false,
      hasTasks: false,
      nameMissing: false,
    });
  });
});

describe('главное меню — данные', () => {
  test.each([
    ['имя из профиля субъекта', undefined, 'Аскар', 'Аскар', false],
    [
      'имя временное — приветствием «Без имени» не становится',
      'default',
      USER_NAME_DEFAULT,
      '',
      true,
    ],
  ] as const)('%s', async (_title, nameSource, seeded, shown, missing) => {
    const screen = await open(new HomeWorld().kit(), {
      name: seeded,
      ...(nameSource === undefined ? {} : { nameSource }),
    });

    expect(dataOf(screen)).toMatchObject({
      name: shown,
      nameMissing: missing,
    });
  });
});

describe('главное меню — отказ чтения записей', () => {
  test('отказ listOwnStudents скрывает только «Моя учёба»: экран готов, остальные двери на месте, дефекта нет', async () => {
    const kit = new HomeWorld().withStudy().kit();
    kit.ucs.answer(
      ListOwnStudentsUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit, { mentor: true });

    expect(screen.view().status).toBe('ready');
    expect(doorsOf(screen)).toEqual([
      'school',
      'courses',
      'mentoring',
      'profile',
    ]);
    expect(dataOf(screen)).toMatchObject({ hasStudy: false });
    expect(kit.faults).toEqual([]);
  });

  // Без записей школа к polis не ходит: молчание — только о том, у кого они есть
  test('polis молчит — «Моя учёба» остаётся: записи есть, их не прочитать', async () => {
    const kit = new HomeWorld().withStudy().kit();
    kit.ucs.answer(
      ListOwnStudentsUcDef,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    const screen = await open(kit, {});

    expect(doorsOf(screen)).toEqual(['school', 'courses', 'study', 'profile']);
    expect(dataOf(screen)).toMatchObject({ hasStudy: true });
  });
});

describe('главное меню — «На мне»', () => {
  test('задачи ждут решения — число в данных, «На мне» после «Моей учёбы»', async () => {
    const kit = new HomeWorld().withStudy().withTasks(3).kit();

    const screen = await open(kit, {});

    expect(dataOf(screen)).toMatchObject({ hasTasks: true, tasksCount: 3 });
    expect(doorsOf(screen)).toEqual([
      'school',
      'courses',
      'study',
      'tasks',
      'profile',
    ]);
    expect(
      kit.ucs.calls
        .filter((call) => call.uc === 'listMyTasks')
        .map((call) => call.input),
    ).toEqual([{}]);
  });

  test('задач нет — числа нет, «На мне» скрыта', async () => {
    const screen = await open(new HomeWorld().withTasks(0).kit(), {});

    expect(dataOf(screen)).toMatchObject({ hasTasks: false });
    expect(dataOf(screen)).not.toHaveProperty('tasksCount');
    expect(doorsOf(screen)).not.toContain('tasks');
  });

  // Есть ли задачи, неизвестно: пропавшая кнопка сказала бы, что их нет
  test('polis молчит — «На мне» остаётся, но без числа', async () => {
    const kit = new HomeWorld().withTasks(3).kit();
    kit.ucs.answer(
      ListMyTasksUcDef,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    const screen = await open(kit, {});

    expect(doorsOf(screen)).toEqual(['school', 'courses', 'tasks', 'profile']);
    expect(dataOf(screen)).toMatchObject({ hasTasks: true });
    expect(dataOf(screen)).not.toHaveProperty('tasksCount');
    expect(kit.faults).toEqual([]);
  });

  test('отказ listMyTasks скрывает только «На мне»: экран готов, дефекта нет', async () => {
    const kit = new HomeWorld().withTasks(3).kit();
    kit.ucs.answer(ListMyTasksUcDef, refuse(CoreErrors.SERVER_INTERNAL.make()));

    const screen = await open(kit, {});

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen)).not.toHaveProperty('tasksCount');
    expect(doorsOf(screen)).toEqual(['school', 'courses', 'profile']);
    expect(kit.faults).toEqual([]);
  });
});

describe('главное меню — двери без параметров', () => {
  test.each([
    ['school', movedTo('schoolHub', {})],
    ['courses', movedTo('courseCard', {})],
    ['study', movedTo('studyHub', {})],
    ['tasks', movedTo('myTasks', {})],
    ['mentoring', movedTo('mentorStreams', {})],
    ['profile', movedTo('profile', {})],
  ] as const)('дверь «%s» → экран', async (action, expected) => {
    const screen = await open(new HomeWorld().withStudy().withTasks(1).kit(), {
      mentor: true,
    });

    expect(await act(screen, action)).toEqual(expected);
  });
});
