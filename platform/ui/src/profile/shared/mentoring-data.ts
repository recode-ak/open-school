import type { StreamView } from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import * as v from 'valibot';
import { silentFlag } from '../../not-received';

/** Статусы потока — значения домена в порядке жизни потока. */
export const MENTORING_STATUSES = [
  'enrollment',
  'active',
  'completed',
  'archived',
] as const satisfies readonly StreamView['status'][];

/** Статус потока ментора. */
const StreamStatusVo = v.pipe(
  v.picklist(MENTORING_STATUSES),
  v.description('Статус потока как есть'),
);

/** Разбивка студентов потока: те же числа, что в шапке «Студентов». */
export const BreakdownVo = v.pipe(
  v.object({
    total: F.int('Студентов'),
    studying: F.int('Учатся, включая ждущих итога и на паузе'),
    left: F.int('Выбыли'),
    passed: F.int('Модуль пройден'),
    notMastered: F.int('Модуль пройден, но не освоен'),
    unfinished: F.int('Модуль не пройден'),
    awaitingOutcome: F.int('Программа пройдена, ждут итога'),
    paused: F.int('На паузе'),
  }),
  v.description('Студенты по положению; `total` — их число'),
);

/** Разбивка студентов. */
export type BreakdownVo = v.InferOutput<typeof BreakdownVo>;

/** Поток ментора: идентификатор, даты, разбивка студентов и число отзывов. */
export const MentoringRowVo = v.object({
  streamId: F.uuid('потока'),
  title: v.pipe(v.string(), v.description('Название потока')),
  status: StreamStatusVo,
  startDate: F.timestamp('начала потока'),
  completedAt: v.pipe(
    v.optional(F.timestamp('завершения потока')),
    v.description('Завершение потока; не завершён — нет'),
  ),
  breakdown: BreakdownVo,
  reviews: F.int(
    'Отзывов студентов о человеке как о менторе в этом потоке; не получены — 0 и `reviewsSilent`',
  ),
  reviewsSilent: silentFlag('сколько отзывов в этом потоке'),
});

/** Поток ментора — карточка окна «Менторство». */
export type MentoringRowVo = v.InferOutput<typeof MentoringRowVo>;

/** Итоги менторства по всем потокам — на каждой карточке. */
export const MentoringSummaryVo = v.object({
  active: F.int('Потоков, которые идут сейчас'),
  breakdown: v.pipe(
    BreakdownVo,
    v.description('Сумма разбивок потоков; `total` — студентов за все потоки'),
  ),
  reviewsAsMentor: v.pipe(
    v.optional(F.int('Отзывов студентов о человеке как о менторе')),
    v.description('Число отзывов о нём как о менторе; нет — поля нет'),
  ),
  reviewsSilent: silentFlag('сколько отзывов о менторе'),
  onlyLatest: v.optional(
    v.pipe(
      v.number(),
      v.integer(),
      v.description(
        'Потоков больше предела чтения: отзывы сосчитаны по стольким последним; нет — по всем',
      ),
    ),
  ),
});

/** Итоги менторства. */
export type MentoringSummaryVo = v.InferOutput<typeof MentoringSummaryVo>;
