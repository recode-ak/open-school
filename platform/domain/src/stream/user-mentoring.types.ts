import { F } from 'dmg-core';
import * as v from 'valibot';
import { StreamState } from './stream/stream.state';
import { StreamProgressSummaryVo } from './stream-progress.types';

/** Строка сводки «Менторство»: поток, который человек ведёт или вёл. */
export const UserMentoringRowVo = v.pipe(
  v.object({
    streamId: F.uuid('потока'),
    polisId: F.uuid('полиса потока'),
    title: F.string('Название потока'),
    status: StreamState.entries.status,
    startDate: F.timestamp('начала потока'),
    completedAt: v.pipe(
      v.optional(F.timestamp('завершения потока')),
      v.description('Завершение потока; не завершён — нет'),
    ),
    breakdown: v.pipe(
      StreamProgressSummaryVo,
      v.description(
        'Студенты потока: число и исходы так же, как у `getStreamProgress` — тот же блок, что в шапке «Студентов»; `total` — «Студентов» потока',
      ),
    ),
  }),
  v.description('Поток ментора с разбивкой его студентов'),
);
export type UserMentoringRow = v.InferOutput<typeof UserMentoringRowVo>;

/** Итоги сводки «Менторство» по всем потокам. */
export const UserMentoringSummaryVo = v.pipe(
  v.object({
    breakdown: v.pipe(
      StreamProgressSummaryVo,
      v.description(
        'Сумма разбивок потоков: человек в двух потоках — в каждом; `total` — «Студентов за все потоки»',
      ),
    ),
  }),
  v.description('Итоги менторства по всем потокам'),
);
export type UserMentoringSummary = v.InferOutput<typeof UserMentoringSummaryVo>;

/** Сводка «Менторство» человека: его потоки и итоги. */
export const UserMentoringVo = v.pipe(
  v.object({
    streams: v.pipe(
      v.array(UserMentoringRowVo),
      v.description(
        'Потоки, где человек — ментор, свежие по старту сверху; статус как есть',
      ),
    ),
    summary: v.pipe(
      v.optional(UserMentoringSummaryVo),
      v.description('Итоги; потоков нет — нет'),
    ),
  }),
  v.description('Сводка менторства человека'),
);
export type UserMentoring = v.InferOutput<typeof UserMentoringVo>;
