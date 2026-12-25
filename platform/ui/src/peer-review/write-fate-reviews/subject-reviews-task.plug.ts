import {
  GetMyCampaignsUcDef,
  PEER_REVIEW_TASK_KINDS,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import { ReviewCampaignScreenDef } from '../shared/review-campaign.screen';
import { FateEndingField, reviewCount } from '../shared/review-data';

/** Первая строка окна «завершил» без итога: снимка у окна нет. */
const ENDED = '✍️ Учёба в потоке «{streamTitle}» закончилась';

/**
 * Вклад отзывов в «Мои задачи» (место «вид задачи», ключ — вид задачи студента
 * «Отзывы после потока»): учёба в потоке закончилась итогом или уходом, окно
 * отзывов открыто, а написано не всем адресатам. Задача о себе — без «о ком»
 * и «⏳ Ждёт». Читает свои живые окна (`getMyCampaigns`) и название потока.
 * Сведения — кому писать и кто увидит, сколько написано, срок окна; адресат
 * один (ментор) — текст про отзыв ментору. «✍️ Написать отзыв» — окно
 * отзывов (сторис `writeFateReviews`). Задача уходит, когда написано всем или
 * окно закрылось.
 */
export const SubjectReviewsTaskPlugDef = PlugDef.define({
  name: 'subjectReviewsTask',
  label: 'Отзывы после потока',
  description:
    'Задача «Моих задач»: учёба студента в потоке закончилась, окно отзывов открыто — написать отзывы ментору и тем, кто учился рядом.',
  socket: TaskKindSocketDef,
  key: PEER_REVIEW_TASK_KINDS.subjectReviews,
  reads: [GetMyCampaignsUcDef, GetStreamUcDef],
  data: v.object({
    campaignId: F.uuid('окна отзывов — адрес окна'),
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    ending: FateEndingField,
    done: reviewCount('Написано отзывов в окне'),
    total: reviewCount('Адресатов в окне'),
    daysLeft: reviewCount('Остаток окна в днях'),
  }),
  texts: {
    title: {
      by: 'ending',
      cases: {
        advanced: `${ENDED}: модуль пройден`,
        not_advanced: `${ENDED}: модуль пройден, но не освоен`,
        unfinished: `${ENDED}: модуль не пройден`,
        self: '✍️ Ты покинул учёбу в потоке «{streamTitle}»',
        stopped: '✍️ Ты перестал учиться в потоке «{streamTitle}»',
      },
      else: ENDED,
    },
    // Кому писать — по числу адресатов: один — ментору, несколько — и соученикам.
    lines: [
      {
        by: 'total',
        cases: {
          1: 'Напиши ментору, что было полезно и что мешало. Отзыв видят все в школе — с твоим именем.',
        },
        else: 'Напиши ментору и тем, кто учился с тобой, что было полезно и что мешало. Отзывы видят все в школе — с твоим именем.',
      },
    ],
    facts: [
      '✍️ Написано: {done} из {total}',
      '📅 Окно закроется через {daysLeft} дн.',
    ],
    // Без точки: «Новая задача» ставит свою точку в конце строки.
    notice: {
      by: 'total',
      cases: {
        1: 'учёба в потоке «{streamTitle}» закончилась — напиши отзыв ментору, окно закроется через {daysLeft} дн',
      },
      else: 'учёба в потоке «{streamTitle}» закончилась — напиши отзывы, окно закроется через {daysLeft} дн',
    },
  },
  variants: {
    write: {
      label: '✍️ Написать отзыв',
      description:
        'Открывает окно отзывов (сторис `writeFateReviews`): кому можно написать и сколько уже написано; после записи — назад в окно с заметкой.',
      hint: 'Выбрать, кому написать отзыв',
      effect: 'откроется окно отзывов этого потока',
      // Переход в свой модуль — на экран `start` сторис `writeFateReviews`.
      to: (): readonly AnyScreenDef[] => [ReviewCampaignScreenDef],
    },
  },
});
