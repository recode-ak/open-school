import { beforeEach, describe, expect, it } from 'bun:test';
import { AppTasksFake } from '@o-scl/domain/projects/testing';
import {
  STREAM_TASK_KINDS,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk, testUuid } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import { EditStreamUc } from './edit-stream.uc';
import {
  FUTURE_START,
  MENTOR_ID,
  makeEnv,
  mentor,
  moderator,
  otherMentor,
  REQ,
  SCHOOL_POLIS,
  START,
  STREAM,
  state,
  T0,
} from './stream-uc.fixture';

// Правка потока: один UC, все поля необязательные («не прислано =
// не менять», `null` очищает необязательный текст и слово), `expectedVersion`.
// Инвариант бьёт только по изменённому полю: набор — всё (+ «не в прошлом» на
// изменённый старт), идёт — тексты, место и слово, завершён — тексты и место, архив — ничего. Старт —
// момент UTC; прежний старт (форма шлёт всё) правилом не проверяется: старый
// поток с прошедшим стартом правится без отказа. `T0` — 15:00 местного 01.06.2026.

const DAY = 24 * 60 * 60 * 1000;
const START_DUE_KEY = { kind: STREAM_TASK_KINDS.startDue, key: STREAM };
const START_DUE = { ...START_DUE_KEY, personIds: [MENTOR_ID] };

let env: ReturnType<typeof makeEnv>;
const uc = () => new EditStreamUc(env.deps, StreamModuleDef);
const base = { streamId: STREAM };

beforeEach(() => {
  env = makeEnv();
});

const savedState = () => env.streams.restoredOrThrow(STREAM).snapshot();
const nothingWritten = () => {
  expect(env.streams.saved).toEqual([]);
  expect(env.ctx.published).toEqual([]);
};

describe('EditStreamUc — права и поиск', () => {
  beforeEach(() => env.streams.seed(state('enrollment')));

  it('ментор потока правит название; события не публикуются', async () => {
    const res = await uc().handle({ ...base, title: 'Другое' }, mentor, REQ);

    expect(expectOk(res)).toEqual({ changed: true });
    expect(savedState().title).toBe('Другое');
    expect(env.ctx.published).toEqual([]);
  });

  it('чужой ментор — ACCESS_DENIED, ничего не записано', async () => {
    const res = await uc().handle(
      { ...base, title: 'Другое' },
      otherMentor,
      REQ,
    );

    expectErr(res, 'ACCESS_DENIED');
    nothingWritten();
  });

  it('потока нет — STREAM_NOT_FOUND { streamId }', async () => {
    const other = '99999999-9999-4999-8999-999999999999';

    const res = await uc().handle(
      { streamId: other, title: 'Другое' },
      mentor,
      REQ,
    );

    const error = expectErr(res, 'STREAM_NOT_FOUND');
    expect(error.payload).toEqual({ streamId: other });
  });

  it('поток чужой школы — тот же «не найден», даже для модератора', async () => {
    env.streams.seed(
      state('enrollment', { schoolId: 'b0000000-0000-4000-8000-000000000002' }),
    );

    const res = await uc().handle({ ...base, title: 'Другое' }, moderator, REQ);

    expect(expectErr(res, 'STREAM_NOT_FOUND').payload).toEqual({
      streamId: STREAM,
    });
    nothingWritten();
  });
});

describe('EditStreamUc — поля и «изменено ли»', () => {
  beforeEach(() => env.streams.seed(state('enrollment')));

  it('все десять полей сразу: тексты и место как есть, старт как пришёл, слово записано', async () => {
    const res = await uc().handle(
      {
        ...base,
        title: 'Новое название',
        description: 'Новое описание',
        goal: 'Цель',
        result: 'Результат',
        rules: 'Правила',
        targetAudience: 'Аудитория',
        additional: 'Дополнительно',
        venue: 'ул. Щукина, 5',
        startDate: FUTURE_START,
        enrollmentKey: 'зимний-набор',
      },
      mentor,
      REQ,
    );

    expect(expectOk(res)).toEqual({ changed: true });
    expect(savedState()).toEqual({
      ...state('enrollment'),
      title: 'Новое название',
      description: 'Новое описание',
      goal: 'Цель',
      result: 'Результат',
      rules: 'Правила',
      targetAudience: 'Аудитория',
      additional: 'Дополнительно',
      venue: 'ул. Щукина, 5',
      startDate: FUTURE_START,
      enrollmentKey: 'зимний-набор',
      enrollmentKeyChangedAt: T0,
      updatedAt: T0,
      version: 1,
    });
  });

  // Граница счёта неверных попыток: ветки момента смены — `StreamAr.edit`
  // (`stream.ar.test.ts`); UC передаёт «сейчас».
  it('замена слова сдвигает момент смены на «сейчас» (now передаётся в агрегат)', async () => {
    env.streams.seed(
      state('enrollment', {
        enrollmentKey: 'старое',
        enrollmentKeyChangedAt: T0 - 60_000,
      }),
    );

    expectOk(
      await uc().handle({ ...base, enrollmentKey: 'новое' }, mentor, REQ),
    );

    expect(savedState().enrollmentKeyChangedAt).toBe(T0);
  });

  it('те же значения — changed: false, запись, версия и updatedAt прежние', async () => {
    env.streams.seed(
      state('enrollment', { goal: 'Цель', enrollmentKey: 'слово' }),
    );

    const res = await uc().handle(
      {
        ...base,
        title: 'Поток JS-1',
        goal: 'Цель',
        startDate: START,
        enrollmentKey: 'слово',
      },
      mentor,
      REQ,
    );

    expect(expectOk(res)).toEqual({ changed: false });
    nothingWritten();
    expect(savedState().version).toBe(0);
  });

  // Остальные поля текста — тот же `v.nullish(...)`; `null` у `venue` и слова
  // идёт через `F.meaning` (`stream.meaning.test.ts`), поэтому слово — отдельно.
  it('null очищает цель: ключа в записи нет', async () => {
    env.streams.seed(state('enrollment', { goal: 'было' }));

    const res = await uc().handle({ ...base, goal: null }, mentor, REQ);

    expect(expectOk(res)).toEqual({ changed: true });
    expect('goal' in savedState()).toBe(false);
  });

  it('null у слова убирает его: ключа в записи нет, момент смены — «сейчас»', async () => {
    env.streams.seed(state('enrollment', { enrollmentKey: 'слово' }));

    const res = await uc().handle(
      { ...base, enrollmentKey: null },
      mentor,
      REQ,
    );

    expect(expectOk(res)).toEqual({ changed: true });
    expect('enrollmentKey' in savedState()).toBe(false);
    expect(savedState().enrollmentKeyChangedAt).toBe(T0);
  });
});

describe('EditStreamUc — старт: «не в прошлом» по моменту', () => {
  beforeEach(() => env.streams.seed(state('enrollment')));

  it('минуту назад — STREAM_START_IN_PAST, ничего не записано', async () => {
    const res = await uc().handle(
      { ...base, startDate: T0 - 60_000 },
      mentor,
      REQ,
    );

    expectErr(res, 'STREAM_START_IN_PAST');
    nothingWritten();
  });

  // Своя логика `load`: прежний старт правилу не передаётся.
  it('старый поток с прошедшим стартом: форма шлёт прежний старт вместе с названием — не «в прошлом»', async () => {
    const OLD_START = Date.UTC(2026, 4, 20, 9);
    env.streams.seed(state('enrollment', { startDate: OLD_START }));

    const res = await uc().handle(
      { ...base, title: 'Другое', startDate: OLD_START },
      mentor,
      REQ,
    );

    expect(expectOk(res)).toEqual({ changed: true });
    expect(savedState().startDate).toBe(OLD_START);
  });
});

describe('EditStreamUc — инвариант «статус × поле»', () => {
  // Владелец инварианта — `StreamAr.edit` (`stream.ar.test.ts`); здесь одна
  // проводка: отказ Ar приходит как ответ UC, пакет правки не записан.
  it('поток идёт: название вместе с новым стартом — STREAM_ENROLLMENT_FIELDS_LOCKED, название не записано', async () => {
    env.streams.seed(state('active', { enrollmentKey: 'слово' }));

    const res = await uc().handle(
      { ...base, title: 'Другое', startDate: FUTURE_START },
      mentor,
      REQ,
    );

    expectErr(res, 'STREAM_ENROLLMENT_FIELDS_LOCKED');
    nothingWritten();
  });
});

describe('EditStreamUc — версия (D-57)', () => {
  it('expectedVersion не совпадает — VERSION_CONFLICT, ничего не записано', async () => {
    env.streams.seed(state('enrollment', { version: 3 }));

    const res = await uc().handle(
      { ...base, title: 'Другое', expectedVersion: 2 },
      mentor,
      REQ,
    );

    expect(expectErr(res, 'VERSION_CONFLICT').payload).toEqual({
      aggregate: 'stream',
      uuid: STREAM,
    });
    nothingWritten();
  });
});

// Д-3 (Ф5): срок без занятий во входе — строка `Nd`/`Nw` (10–90), UC переводит
// её в дни; неверный срок — отказ схемы входа, поток не тронут. Замки по
// статусу — `StreamAr.edit` (`stream.ar.test.ts`).
describe('EditStreamUc — срок без занятий', () => {
  beforeEach(() => env.streams.seed(state('active')));

  it("'2w' → поток 14 дней", async () => {
    const res = await uc().handle({ ...base, idleTerm: '2w' }, mentor, REQ);

    expect(expectOk(res)).toEqual({ changed: true });
    expect(savedState().idleTermDays).toBe(14);
  });

  it.each(['9d', '91d', '13w', ''])(
    '%p — INPUT_VALIDATION, поток не тронут',
    async (idleTerm) => {
      const res = await uc().handle({ ...base, idleTerm }, mentor, REQ);

      expectErr(res, 'INPUT_VALIDATION');
      nothingWritten();
    },
  );

  it('срок не прислан — при правке описания прежний', async () => {
    env.streams.seed(state('active', { idleTermDays: 20 }));

    const res = await uc().handle(
      { ...base, description: 'Другое' },
      mentor,
      REQ,
    );

    expect(expectOk(res)).toEqual({ changed: true });
    expect(savedState().idleTermDays).toBe(20);
  });
});

describe('EditStreamUc — название занято', () => {
  const OTHER_STREAM = '1b6f2c1e-8a4d-4f3b-9c2e-1d5a7b9e3f11';
  const seed = (otherTitle: string) =>
    env.streams.seed(
      state('enrollment'),
      state('completed', { uuid: OTHER_STREAM, title: otherTitle }),
    );

  it('название другого потока — STREAM_TITLE_TAKEN, ничего не записано', async () => {
    seed('Поток JS-2');

    const res = await uc().handle(
      { ...base, title: 'поток js-2' },
      mentor,
      REQ,
    );

    expectErr(res, 'STREAM_TITLE_TAKEN');
    nothingWritten();
  });

  it('название потока, которого ещё ждёт polis, — тоже занято', async () => {
    env.streams.seed(
      state('enrollment'),
      state('enrollment', {
        uuid: OTHER_STREAM,
        title: 'Поток JS-2',
        begun: { action: 'create', at: T0, calledAt: T0, by: MENTOR_ID },
      }),
    );

    const res = await uc().handle(
      { ...base, title: 'Поток JS-2' },
      mentor,
      REQ,
    );

    expectErr(res, 'STREAM_TITLE_TAKEN');
  });

  it('название занял новый поток, пока шла правка, — ничего не записано', async () => {
    env.streams.seed(state('enrollment'));
    const { marks } = env.streams;
    env.streams.marks = async () => {
      const before = await marks();
      seed('Поток JS-2');
      return before;
    };

    const res = await uc().handle(
      { ...base, title: 'Поток JS-2' },
      mentor,
      REQ,
    );

    expectErr(res, 'STREAM_TITLE_TAKEN');
    nothingWritten();
  });

  it('название занято в другой школе — правка проходит', async () => {
    env.streams.seed(
      state('enrollment'),
      state('active', {
        uuid: OTHER_STREAM,
        title: 'Поток JS-2',
        schoolId: 'b0000000-0000-4000-8000-000000000002',
      }),
    );

    const res = await uc().handle(
      { ...base, title: 'Поток JS-2' },
      mentor,
      REQ,
    );

    expect(expectOk(res)).toEqual({ changed: true });
  });

  it('своё же название в другом регистре — правка проходит', async () => {
    seed('Поток JS-2');

    const res = await uc().handle(
      { ...base, title: 'ПОТОК JS-1' },
      mentor,
      REQ,
    );

    expect(expectOk(res)).toEqual({ changed: true });
  });

  it('название не менялось, а такое же уже есть — описание правится', async () => {
    seed('Поток JS-1');

    const res = await uc().handle(
      { ...base, title: 'Поток JS-1', description: 'Другое' },
      mentor,
      REQ,
    );

    expect(expectOk(res)).toEqual({ changed: true });
  });
});

describe('EditStreamUc — дело «Запустить поток»', () => {
  /** 12:00 по школе третьего дня: старт первого давно наступил. */
  const NOW = T0 + 2 * DAY;
  const { polisId } = new DerivedPolisIds(SCHOOL_POLIS, STREAM);
  let polis: AppTasksFake;

  beforeEach(() => {
    polis = new AppTasksFake();
    env.ctx.setNow(NOW);
  });

  const edit = (input: { startDate?: number; title?: string }) =>
    new EditStreamUc(
      { ...env.deps, facades: new ModuleFacades([polis.facade]) },
      StreamModuleDef,
    ).handle({ ...base, ...input }, mentor, REQ);

  it('старт перенесён вперёд — дело отменено до записи, под очередью', async () => {
    env.streams.seed(state('enrollment'));
    polis.seed({ ...START_DUE, polisId });

    expectOk(await edit({ startDate: FUTURE_START }));

    expect(polis.written).toEqual([
      ['closeAppTask', { ...START_DUE_KEY, outcome: 'cancelled' }],
    ]);
    expect(savedState().startDate).toBe(FUTURE_START);
    expect(env.deps.taskTurns.taken).toEqual(['tasks']);
  });

  it('старт перенесён на сегодня — дело открыто тихо: ментор сделал это сам', async () => {
    env.streams.seed(state('enrollment', { startDate: FUTURE_START }));

    expectOk(await edit({ startDate: NOW + 60_000 }));

    expect(polis.written).toMatchObject([
      ['openAppTask', { ...START_DUE, polisId, quiet: true }],
    ]);
  });

  it('старт не менялся — polis не звали: молчит он, а правка проходит', async () => {
    env.streams.seed(state('enrollment'));
    polis.silence();

    expectOk(await edit({ title: 'Другое', startDate: START }));

    expect(polis.facade.received).toEqual([]);
  });

  it('polis молчит — отказ, старт прежний', async () => {
    env.streams.seed(state('enrollment'));
    polis.seed({ ...START_DUE, polisId }).silence();

    expectErr(
      await edit({ startDate: FUTURE_START, title: 'Другое' }),
      'SERVICE_UNAVAILABLE',
    );

    nothingWritten();
  });

  it('название занято — отказ о нём, дело не тронуто', async () => {
    env.streams.seed(
      state('enrollment'),
      state('enrollment', { uuid: testUuid(5), title: 'Занято' }),
    );
    polis.seed({ ...START_DUE, polisId });

    expectErr(
      await edit({ startDate: FUTURE_START, title: 'Занято' }),
      'STREAM_TITLE_TAKEN',
    );

    expect(polis.written).toEqual([]);
  });
});
