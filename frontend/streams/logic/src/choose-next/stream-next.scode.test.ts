import { describe, expect, test } from 'bun:test';
import { StudentErrors } from '@o-scl/domain/stream/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { STREAM_NEXT_TEXTS, StreamNextScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MODULE,
  MODULE_TITLE,
  NEXT_MODULE,
  type NextPreference,
  type RecordStatus,
  StreamsWorld,
  streamId,
  streamOf,
  subjectContext,
  VIEWER,
} from '../streams-world.test-kit';

// Код экрана «Что дальше?»: исход записи и выбор — из ответа
// `getStudentInStream`, название — из `getStream`; доступность действий
// экран по статусу не пересчитывает, а берёт из флагов данных (D-72).
// «Дальше» — только у прошедшего (`advanced`), «повторить» и «не решил» — у
// любого из трёх исходов (`advanced`, `not_advanced`, `unfinished`); подпись
// исхода — своя у каждого; вне завершения действий нет. Команда шлёт литерал выбора,
// `done` ведёт на итог выбора `streamNextChosen`; отказ домена — тот же адрес,
// экран перечитан. Правила самого выбора —
// в `StudentAr.choosePreference`; тексты вида — в `stream-next.view.test.ts`.

const trace = requestTrace('r-act');
const STREAM = streamId(1);

const ADVANCED_NOTE = STREAM_NEXT_TEXTS.advanced;
const NOT_ADVANCED_NOTE = STREAM_NEXT_TEXTS.notAdvanced;
const UNFINISHED_NOTE = STREAM_NEXT_TEXTS.unfinished;
const STUDYING_NOTE = STREAM_NEXT_TEXTS.studying;
const LEFT_NOTE = STREAM_NEXT_TEXTS.left;
const NOBODY_NOTE = STREAM_NEXT_TEXTS.nobody;
const UNDECIDED = STREAM_NEXT_TEXTS.preference.undecided;
const NEXT_DISABLED = StudentErrors.NEXT_NOT_ALLOWED.label;

/** Мир с потоком 1 и записью зрителя; нет `status` — записи нет. */
const world = (status?: RecordStatus, preference?: NextPreference) => {
  const base = new StreamsWorld().withStream(streamOf(1));
  return status === undefined
    ? base
    : base.withRecord(STREAM, status, preference);
};

const open = (kit: RuntimeKit, id = STREAM) =>
  kit.runtime.open(
    StreamNextScreenDef.at({ streamId: id }),
    RuntimeKit.options(subjectContext(VIEWER)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const actionOf = (screen: Opened, name: string) =>
  screen.view().actions.find((action) => action.name === name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

describe('«Что дальше?» — следующий модуль и срок темы', () => {
  test('прошёл, модуль не последний: название следующего модуля из курса', async () => {
    const kit = world('advanced').withNextModule().kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({ nextModuleTitle: MODULE_TITLE });
    expect(screen.view().data).not.toHaveProperty('isLastModule');
    expect(callsOf(kit, 'getModulePlace').map((call) => call.input)).toEqual([
      { moduleId: MODULE },
    ]);
    expect(callsOf(kit, 'getModule').map((call) => call.input)).toEqual([
      { moduleId: NEXT_MODULE },
    ]);
  });

  test('место модуля не прочиталось: ни названия, ни признака последнего — экран открыт', async () => {
    const screen = await open(world('advanced').withoutModulePlace().kit());

    expect(screen.view().data).not.toHaveProperty('nextModuleTitle');
    expect(screen.view().data).not.toHaveProperty('isLastModule');
    expect(screen.view().data).toMatchObject({ canChooseNext: true });
  });

  test('место модуля неизвестно (ok(undefined)): ни названия, ни признака последнего, выбор «дальше» доступен', async () => {
    const screen = await open(world('advanced').withUnknownModulePlace().kit());

    expect(screen.view().data).not.toHaveProperty('nextModuleTitle');
    expect(screen.view().data).not.toHaveProperty('isLastModule');
    expect(screen.view().data).toMatchObject({ canChooseNext: true });
  });

  test('следующий модуль есть, но не читается: названия нет, признака последнего — тоже', async () => {
    const screen = await open(
      world('advanced').withNextModule().withoutModule().kit(),
    );

    expect(screen.view().data).not.toHaveProperty('nextModuleTitle');
    expect(screen.view().data).not.toHaveProperty('isLastModule');
  });

  test('у темы срок удаления — день в данных', async () => {
    const w = new StreamsWorld()
      .withStream(streamOf(1, { topicRemovalDay: '2026-12-11' }))
      .withRecord(STREAM, 'not_advanced');

    const screen = await open(w.kit());

    expect(screen.view().data).toMatchObject({ topicRemovalDay: '2026-12-11' });
  });
});

describe('«Что дальше?» — данные по исходу записи', () => {
  test('прошёл (advanced), выбора не делал: «дальше» и «повторить» доступны, строка про оба основания, выбор — «Пока не решил»', async () => {
    const kit = world('advanced').kit();

    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({
      streamTitle: 'Поток 1',
      choiceNoteLabel: ADVANCED_NOTE,
      preferenceLabel: UNDECIDED,
      isLastModule: true,
      canChooseNext: true,
      canChooseRepeat: true,
    });
    expect(callsOf(kit, 'getStream').map((call) => call.input)).toEqual([
      { streamId: STREAM },
    ]);
    expect(
      callsOf(kit, 'getStudentInStream').map((call) => call.input),
    ).toEqual([{ streamId: STREAM }]);
  });

  test('не прошёл (not_advanced): «дальше» недоступно, «повторить» доступно; курс о следующем модуле не спрашивается', async () => {
    const kit = world('not_advanced').withNextModule().kit();
    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({
      streamTitle: 'Поток 1',
      choiceNoteLabel: NOT_ADVANCED_NOTE,
      preferenceLabel: UNDECIDED,
      canChooseNext: false,
      canChooseRepeat: true,
    });
    expect(callsOf(kit, 'getModulePlace')).toEqual([]);
  });

  test('не пройден (unfinished): своя подпись исхода, «дальше» недоступно, «повторить» доступно; курс о следующем модуле не спрашивается', async () => {
    const kit = world('unfinished').withNextModule().kit();
    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({
      streamTitle: 'Поток 1',
      choiceNoteLabel: UNFINISHED_NOTE,
      preferenceLabel: UNDECIDED,
      canChooseNext: false,
      canChooseRepeat: true,
    });
    expect(callsOf(kit, 'getModulePlace')).toEqual([]);
  });

  test.each(['wants_next', 'wants_repeat', 'undecided'] as const)(
    'выбор %s — подпись выбора из таблицы текстов',
    async (preference) => {
      const screen = await open(world('advanced', preference).kit());

      expect(screen.view().data).toMatchObject({
        preferenceLabel: STREAM_NEXT_TEXTS.preference[preference],
      });
    },
  );

  test('запись идёт (active): выбор появится после завершения — строка-причина, действий выбора нет', async () => {
    const screen = await open(world('active').kit());

    expect(screen.view().data).toStrictEqual({
      streamTitle: 'Поток 1',
      noteLabel: STUDYING_NOTE,
      canChooseNext: false,
      canChooseRepeat: false,
    });
  });

  test('ушёл (abandoned): выбирать нечего', async () => {
    const screen = await open(world('abandoned').kit());

    expect(screen.view().data).toStrictEqual({
      streamTitle: 'Поток 1',
      noteLabel: LEFT_NOTE,
      canChooseNext: false,
      canChooseRepeat: false,
    });
  });

  test('записи нет (пришёл по ссылке другой человек): «не записан», выбирать нечего', async () => {
    const screen = await open(world().kit());

    expect(screen.view().data).toStrictEqual({
      streamTitle: 'Поток 1',
      noteLabel: NOBODY_NOTE,
      canChooseNext: false,
      canChooseRepeat: false,
    });
  });
});

describe('«Что дальше?» — доступность действий', () => {
  test('прошёл: три выбора и «К потоку» доступны', async () => {
    const screen = await open(world('advanced').kit());

    expect(actionNames(screen)).toEqual([
      'wantsNext',
      'wantsRepeat',
      'undecided',
      'toStream',
    ]);
    for (const name of actionNames(screen)) {
      expect(actionOf(screen, name)?.availability).toEqual({
        kind: 'available',
      });
    }
  });

  test('не прошёл: «дальше» отключено с причиной, «повторить», «не решил» и «К потоку» доступны', async () => {
    const screen = await open(world('not_advanced').kit());

    expect(actionNames(screen)).toEqual([
      'wantsNext',
      'wantsRepeat',
      'undecided',
      'toStream',
    ]);
    expect(actionOf(screen, 'wantsNext')?.availability).toEqual({
      kind: 'disabled',
      text: NEXT_DISABLED,
    });
    expect(actionOf(screen, 'wantsRepeat')?.availability).toEqual({
      kind: 'available',
    });
    expect(actionOf(screen, 'undecided')?.availability).toEqual({
      kind: 'available',
    });
  });

  test('записи нет: три выбора скрыты, остаётся «К потоку»', async () => {
    const screen = await open(world().kit());

    expect(actionNames(screen)).toEqual(['toStream']);
    expect(actionOf(screen, 'toStream')?.availability).toEqual({
      kind: 'available',
    });
  });
});

describe('«Что дальше?» — выбор', () => {
  test.each([
    ['wantsNext', 'wants_next'],
    ['wantsRepeat', 'wants_repeat'],
    ['undecided', 'undecided'],
  ] as const)(
    '«%s» — setNextPreference с потоком и литералом %s без ввода человека, переход на итог выбора',
    async (action, preference) => {
      const kit = world('advanced').kit();
      const screen = await open(kit);

      const outcome = await screen.act({ action, revision: 1, trace });

      expect(outcome).toEqual(
        movedTo('streamNextChosen', { streamId: STREAM }),
      );
      expect(
        callsOf(kit, 'setNextPreference').map((call) => call.input),
      ).toEqual([{ streamId: STREAM, preference }]);
    },
  );
});

describe('«Что дальше?» — отказы домена', () => {
  test('NEXT_NOT_ALLOWED перехвачен: экран перечитан — «дальше» теперь отключено', async () => {
    const w = world('advanced').withNextRefusal(
      StudentErrors.NEXT_NOT_ALLOWED.make(),
    );
    const screen = await open(w.kit());
    // Пока человек смотрел экран, исход записи сменился на «не прошёл».
    w.withRecord(STREAM, 'not_advanced');

    const outcome = await screen.act({
      action: 'wantsNext',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(screen.view().data).toMatchObject({ canChooseNext: false });
    expect(actionOf(screen, 'wantsNext')?.availability).toMatchObject({
      kind: 'disabled',
    });
  });

  test('отказ прав домена (ACCESS_DENIED) не перехвачен — вид отказа беседы, экран прежний', async () => {
    const w = world('advanced').withNextRefusal(
      CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
    );
    const screen = await open(w.kit());
    const before = screen.view().data;

    const outcome = await screen.act({
      action: 'wantsRepeat',
      revision: 1,
      trace,
    });

    expect(outcome).toMatchObject({
      kind: 'refused',
      refusal: { code: 'ACCESS_DENIED', caught: false },
    });
    expect(screen.view().data).toEqual(before);
  });
});

describe('«Что дальше?» — «К потоку» и границы адреса', () => {
  test('«К потоку» — переход на карточку этого потока', async () => {
    const screen = await open(world('advanced').kit());

    const outcome = await screen.act({
      action: 'toStream',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(movedTo('streamCard', { streamId: STREAM }));
  });
});

describe('«Что дальше?» — примеры и загрузка', () => {
  /** Примеры экрана по имени: ожидаемые данные берём из самих примеров. */
  const examples: Record<string, { params: unknown; data: unknown }> =
    StreamNextScreenDef.examples;

  test.each([
    ['notAdvanced', 'not_advanced'],
    ['unfinished', 'unfinished'],
  ] as const)(
    'пример %s: загрузка по записи %s даёт данные примера',
    async (name, status) => {
      const example = examples[name];
      expect(example).toBeDefined();
      const data = example?.data as {
        streamTitle: string;
        topicRemovalDay?: string;
      };
      const w = new StreamsWorld()
        .withStream(
          streamOf(1, {
            title: data.streamTitle,
            ...(data.topicRemovalDay === undefined
              ? {}
              : { topicRemovalDay: data.topicRemovalDay }),
          }),
        )
        .withRecord(STREAM, status);

      const screen = await open(w.kit());

      expect(screen.view().data).toStrictEqual(example?.data);
    },
  );
});
