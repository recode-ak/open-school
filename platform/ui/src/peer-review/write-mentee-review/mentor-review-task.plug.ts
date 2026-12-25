import {
  GetMyCampaignsUcDef,
  PEER_REVIEW_TASK_KINDS,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import { FateEndingField, reviewCount } from '../shared/review-data';
import { ReviewInputScreenDef } from '../shared/review-input.screen';

/** Первая строка без окончания: снимка у окна нет. */
const ENDED = '✍️ {name} — учёба в потоке «{streamTitle}» закончилась';

/**
 * Вклад отзывов в «Мои задачи» (место «вид задачи», ключ — вид задачи ментора
 * «Отзыв о подопечном»): окно отзывов о подопечном открыто, а ментор ещё не
 * написал. Читает свои живые окна (`getMyCampaigns` — только свои),
 * название потока и имя подопечного. О ком — подопечный; «⏳ Ждёт» нет.
 * Чем кончилась учёба — снимок окна: итог модуля или уход («покинул учёбу»,
 * «перестал учиться»). «✍️ Написать отзыв» — сразу ввод отзыва подопечному
 * (сторис `writeMenteeReview`). Задача уходит, когда отзыв записан или окно
 * закрылось.
 */
export const MentorReviewTaskPlugDef = PlugDef.define({
  name: 'mentorReviewTask',
  label: 'Отзыв о подопечном',
  description:
    'Задача «Моих задач»: учёба подопечного в потоке закончилась, окно отзывов открыто — ментору написать отзыв о нём.',
  socket: TaskKindSocketDef,
  key: PEER_REVIEW_TASK_KINDS.mentorReview,
  reads: [GetMyCampaignsUcDef, GetStreamUcDef, GetUsersByIdsUcDef],
  data: v.object({
    campaignId: F.uuid('окна отзывов — адрес ввода'),
    subjectId: F.uuid('подопечного — адресат отзыва'),
    name: v.pipe(
      v.string(),
      v.description('Имя подопечного; профиля нет — «Студент»'),
    ),
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    ending: FateEndingField,
    daysLeft: reviewCount('Остаток окна в днях'),
  }),
  texts: {
    title: {
      by: 'ending',
      cases: {
        advanced: `${ENDED}: модуль пройден`,
        not_advanced: `${ENDED}: модуль пройден, но не освоен`,
        unfinished: `${ENDED}: модуль не пройден`,
        self: `${ENDED}: студент покинул учёбу`,
        stopped: `${ENDED}: студент перестал учиться`,
      },
      else: ENDED,
    },
    lines: [
      'Напиши, что получалось и над чем стоит поработать. Отзыв видят все в школе и сам подопечный — с твоим именем.',
    ],
    facts: ['📅 Окно закроется через {daysLeft} дн.'],
    // Без точки: «Новая задача» ставит свою точку в конце строки.
    notice: 'отзыв о подопечном — {name}, окно закроется через {daysLeft} дн',
  },
  variants: {
    write: {
      label: '✍️ Написать отзыв',
      description:
        'Открывает ввод отзыва подопечному в этом окне (сторис `writeMenteeReview`); после записи — назад в «Мои задачи», задачи нет.',
      hint: 'Написать отзыв о подопечном',
      effect:
        'откроется ввод отзыва; пока окно открыто, текст можно переписать',
      // Переход в свой модуль — на экран `start` сторис `writeMenteeReview`.
      to: (): readonly AnyScreenDef[] => [ReviewInputScreenDef],
    },
  },
});
