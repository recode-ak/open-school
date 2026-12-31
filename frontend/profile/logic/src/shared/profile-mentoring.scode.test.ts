import { describe, expect, test } from 'bun:test';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamUcDef,
  GetUserMentoringUcDef,
  GetUserStudyUcDef,
  type UserMentoringRow,
} from '@o-scl/domain/stream/contract';
import { streamPolisOf } from '@o-scl/domain/stream/testing';
import { ReviewWorldPolis } from '@o-scl/fe-app/testing';
import { ProfileMentoringScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import type { ScreenInstance } from 'dmg-ui';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  AUTHOR,
  breakdownOf,
  MENTOR,
  mentoringRow,
  movedTo,
  OWNER,
  ProfileWorld,
  refuse,
  STREAM_START,
  streamIdOf,
  VIEWER,
} from '../profile-world.test-kit';

// Код окна «Менторство»: обязательное чтение `getUserMentoring` — ровно один
// раз. Экран не ломают: два числа отзывов о менторе из polis
// (`listPersonAnswers`, нужен только `total`) — по всем потокам и по показанному;
// polis не ответил — признак `reviewsSilent` вместо нуля; `getStream` показанного
// потока — признак `canManage`.
// Карточка — поток номер `page` в порядке домена (за концом — последний);
// сводка (`summary`: «Идёт сейчас», разбивка домена, отзывы о менторе) — на
// каждой карточке. «Вёл потоков» — `total`. Данные карточки: `row`
// (`streamId`, `title`, `status`, `startDate`, `completedAt?`, `breakdown`,
// `reviews`), `summary` (`active`, `breakdown`, `reviewsAsMentor?`),
// `canManage`. Слова — вид окна, снимки — примеры.

const trace = requestTrace('r-act');

const FINISHED = Date.UTC(2026, 5, 20, 10);

const open = (kit: RuntimeKit, page = 0) =>
  kit.runtime.open(
    ProfileMentoringScreenDef.at({ userId: OWNER, page }),
    RuntimeKit.options(),
  );

const dataOf = async (
  world: ProfileWorld,
  page = 0,
): Promise<Record<string, unknown>> =>
  (await open(world.kit(), page)).view().data as Record<string, unknown>;

const available = (screen: ScreenInstance) =>
  screen
    .view()
    .actions.filter((action) => action.availability.kind === 'available')
    .map((action) => action.name)
    .sort();

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

const rowsOf = (count: number): UserMentoringRow[] =>
  Array.from({ length: count }, (_, n) => mentoringRow(n + 1));

/** Закрытый круг потока `n`: студент сказал о менторе — человеке окна. */
const toldIn = (n: number, author = AUTHOR) => ({
  ...{ streamId: streamIdOf(n), subjectId: author, mentorId: OWNER },
  closedAt: FINISHED + n,
  said: { [author]: { [OWNER]: `Отзыв за поток ${n}` } },
});

/**
 * Два отзыва потока 1 и один — потока 2; потоку 3 отзывов нет. Ещё о нём сказал
 * его ментор — когда он сам учился в потоке 1: к менторству это не относится.
 */
const REVIEWS = () =>
  [
    toldIn(1),
    toldIn(1, VIEWER),
    toldIn(2),
    {
      ...{ streamId: streamIdOf(1), subjectId: OWNER, mentorId: MENTOR },
      closedAt: FINISHED,
      said: { [MENTOR]: { [OWNER]: 'Хороший студент' } },
    },
  ].reduce((polis, round) => polis.with(round), new ReviewWorldPolis());

/** Чтение числа отзывов о менторе в полисах этих потоков. */
const countIn = (...streams: number[]) => ({
  personIds: [OWNER],
  polisIds: streams.map((n) => streamPolisOf(streamIdOf(n))),
  asCodes: ['mentor'],
  offset: 0,
  limit: 50,
});

describe('окно «Менторство» — чтения', () => {
  test('getUserMentoring и getStream показанного потока — по одному разу, отзывы — два числа: по всем потокам и по показанному', async () => {
    const kit = new ProfileWorld()
      .withMentoring(rowsOf(3))
      .withPolis(REVIEWS())
      .kit();

    await open(kit, 1);

    expect(
      callsOf(kit, GetUserMentoringUcDef.name).map((call) => call.input),
    ).toStrictEqual([{ userId: OWNER }]);
    expect(
      callsOf(kit, ListPersonAnswersUcDef.name).map((call) => call.input),
    ).toStrictEqual([countIn(1, 2, 3), countIn(2)]);
    expect(
      callsOf(kit, GetStreamUcDef.name).map((call) => call.input),
    ).toStrictEqual([{ streamId: streamIdOf(2) }]);
  });

  test('потоков нет — ни getStream, ни отзывы не читаются', async () => {
    const kit = new ProfileWorld().kit();

    await open(kit);

    expect(callsOf(kit, GetStreamUcDef.name)).toEqual([]);
    expect(callsOf(kit, ListPersonAnswersUcDef.name)).toEqual([]);
  });

  test('отказ getUserMentoring — отказ экрана', async () => {
    const kit = new ProfileWorld().withMentoring(rowsOf(1)).kit();
    kit.ucs.answer(
      GetUserMentoringUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const view = (await open(kit)).view();

    expect(view).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVER_INTERNAL' },
    });
  });

  test('polis не ответил — окно открыто, у обоих чисел признак, а не ноль; кнопки нет, дефекта нет', async () => {
    const kit = new ProfileWorld()
      .withMentoring(rowsOf(1))
      .withPolis(REVIEWS())
      .kit();
    kit.ucs.answer(
      ListPersonAnswersUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);
    const data = screen.view().data as { summary: object };

    expect(screen.view().status).toBe('ready');
    expect(data).toMatchObject({
      row: { reviews: 0, reviewsSilent: true },
      summary: { reviewsSilent: true },
    });
    expect(Object.keys(data.summary)).not.toContain('reviewsAsMentor');
    expect(available(screen)).not.toContain('reviews');
    expect(kit.faults).toEqual([]);
  });

  test('отказ getStream — окно открыто, «Студенты» скрыты, дефекта нет', async () => {
    const kit = new ProfileWorld().withMentoring(rowsOf(1)).kit();
    kit.ucs.answer(GetStreamUcDef, refuse(CoreErrors.SERVER_INTERNAL.make()));

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(available(screen)).not.toContain('students');
    expect(kit.faults).toEqual([]);
  });

  test.each([
    ['поток карточки', GetStreamUcDef],
    ['окно «Студенчество»', GetUserStudyUcDef],
  ])('сервис молчит (%s) — отказ, а не окно без кнопок', async (_, read) => {
    const kit = new ProfileWorld().withMentoring(rowsOf(1)).kit();
    kit.ucs.answer(
      read,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    expect((await open(kit)).view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVICE_UNAVAILABLE' },
    });
  });
});

describe('окно «Менторство» — сводка на каждой карточке', () => {
  const summary = {
    breakdown: breakdownOf({
      total: 31,
      studying: 2,
      passed: 20,
      notMastered: 4,
      left: 5,
    }),
  };
  const world = () =>
    new ProfileWorld()
      .withMentoring(
        [
          mentoringRow(1, { status: 'active' }),
          mentoringRow(2),
          mentoringRow(3, { status: 'active' }),
          mentoringRow(4, { status: 'enrollment' }),
        ],
        summary,
      )
      .withPolis(REVIEWS());

  test.each([0, 1, 3, 9])(
    'карточка %p: потоков, «Идёт сейчас» (только active), разбивка домена как есть, отзывы о менторе',
    async (page) => {
      const data = await dataOf(world(), page);

      expect(data).toMatchObject({
        total: 4,
        summary: {
          active: 2,
          breakdown: summary.breakdown,
          reviewsAsMentor: 3,
        },
      });
    },
  );

  test('«Студентов за все потоки» — breakdown итогов домена, а не пересчёт строк', async () => {
    const data = (await dataOf(world())) as {
      summary: { breakdown: { total: number } };
    };

    expect(data.summary.breakdown.total).toBe(31);
  });

  test('потоков больше ста — отзывы сосчитаны по ста последним по старту, и это в данных', async () => {
    const rows = rowsOf(103).map((row, i) => ({
      ...row,
      startDate: STREAM_START + (103 - i),
    }));
    const kit = new ProfileWorld()
      .withMentoring(rows)
      .withPolis(REVIEWS().with(toldIn(103)))
      .kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({
      total: 103,
      summary: { reviewsAsMentor: 3, onlyLatest: 100 },
    });
    expect(callsOf(kit, ListPersonAnswersUcDef.name)[0]?.input).toEqual(
      countIn(...Array.from({ length: 100 }, (_, i) => i + 1)),
    );
  });

  test('отзывов о менторе нет — поля нет', async () => {
    const data = (await dataOf(
      new ProfileWorld().withMentoring(rowsOf(1)),
    )) as { summary: object };

    expect(Object.keys(data.summary)).not.toContain('reviewsAsMentor');
  });

  test('потоков нет: карточки и сводки нет', async () => {
    const data = await dataOf(new ProfileWorld());

    expect(data).toMatchObject({ index: 0, total: 0 });
    expect(Object.keys(data)).not.toContain('row');
    expect(Object.keys(data)).not.toContain('summary');
  });
});

describe('окно «Менторство» — карточка потока', () => {
  test('идентификатор, название, статус, старт, конец, разбивка домена и число отзывов потока', async () => {
    const breakdown = breakdownOf({ total: 8, passed: 6, unfinished: 2 });
    const world = new ProfileWorld()
      .withMentoring([
        mentoringRow(1, {
          status: 'completed',
          completedAt: FINISHED,
          breakdown,
        }),
      ])
      .withPolis(REVIEWS());

    const data = await dataOf(world);

    expect((data as { row: unknown }).row).toStrictEqual({
      streamId: streamIdOf(1),
      title: 'Поток 1',
      status: 'completed',
      startDate: STREAM_START,
      completedAt: FINISHED,
      breakdown,
      reviews: 2,
    });
  });

  test('поток не завершён — конца нет', async () => {
    const data = (await dataOf(
      new ProfileWorld().withMentoring([mentoringRow(1, { status: 'active' })]),
    )) as { row: object };

    expect(Object.keys(data.row)).not.toContain('completedAt');
  });

  test.each([
    [0, 2],
    [1, 1],
    [2, 0],
  ])(
    'отзывы по потоку: карточка %p — %p (число по полису потока)',
    async (page, reviews) => {
      const data = await dataOf(
        new ProfileWorld().withMentoring(rowsOf(3)).withPolis(REVIEWS()),
        page,
      );

      expect(data).toMatchObject({ row: { reviews } });
    },
  );
});

describe('окно «Менторство» — листание', () => {
  test('номер за концом — последний поток', async () => {
    const data = await dataOf(new ProfileWorld().withMentoring(rowsOf(3)), 7);

    expect(data).toMatchObject({ index: 2, row: { title: 'Поток 3' } });
  });

  test.each([
    [0, ['next']],
    [1, ['prev', 'next']],
    [2, ['prev']],
  ] as const)('карточка %p — кнопки листания %p', async (page, shown) => {
    const screen = await open(
      new ProfileWorld().withMentoring(rowsOf(3)).kit(),
      page,
    );

    expect(
      available(screen).filter((name) => name === 'prev' || name === 'next'),
    ).toEqual([...shown].sort());
  });

  test.each([
    ['prev', 0],
    ['next', 2],
  ] as const)(
    '«%s» со второй карточки — тот же экран, тот же userId, страница %p',
    async (action, page) => {
      const screen = await open(
        new ProfileWorld().withMentoring(rowsOf(3)).kit(),
        1,
      );

      const outcome = await screen.act({ action, revision: 1, trace });

      expect(outcome).toEqual(
        movedTo('profileMentoring', { userId: OWNER, page }),
      );
    },
  );
});

describe('окно «Менторство» — действия карточки', () => {
  const managed = (reviews = REVIEWS()) =>
    new ProfileWorld()
      .withMentoring(rowsOf(3))
      .withPolis(reviews)
      .withStream({ title: 'Поток', startDate: STREAM_START, canManage: true });

  test('«Отзывы» — только если по потоку есть отзывы; ведёт на отзывы ментора этого потока с первой карточки', async () => {
    const withReviews = await open(managed().kit(), 1);
    const without = await open(managed().kit(), 2);

    expect(available(withReviews)).toContain('reviews');
    expect(available(without)).not.toContain('reviews');
    expect(
      await withReviews.act({ action: 'reviews', revision: 1, trace }),
    ).toEqual(
      movedTo('profileReviews', {
        userId: OWNER,
        streamId: streamIdOf(2),
        role: 'mentor',
        page: 0,
      }),
    );
  });

  test('«Студенты» — только если читатель управляет потоком; ведёт на студентов этого потока', async () => {
    const own = await open(managed().kit(), 1);
    const foreign = await open(
      managed()
        .withStream({
          title: 'Поток',
          startDate: STREAM_START,
          canManage: false,
        })
        .kit(),
      1,
    );

    expect(available(own)).toContain('students');
    expect(available(foreign)).not.toContain('students');
    expect(await own.act({ action: 'students', revision: 1, trace })).toEqual(
      movedTo('studentCard', { streamId: streamIdOf(2) }),
    );
  });

  test('«Поток» — на карточку потока; виден всегда, когда карточка есть', async () => {
    const screen = await open(
      new ProfileWorld().withMentoring(rowsOf(3)).kit(),
      1,
    );

    expect(available(screen)).toContain('stream');
    expect(await screen.act({ action: 'stream', revision: 1, trace })).toEqual(
      movedTo('streamCard', { streamId: streamIdOf(2) }),
    );
  });

  test('потоков нет — ни «Отзывы», ни «Студенты», ни «Поток»', async () => {
    const screen = await open(new ProfileWorld().kit());

    for (const name of ['reviews', 'students', 'stream']) {
      expect(available(screen)).not.toContain(name);
    }
  });
});
