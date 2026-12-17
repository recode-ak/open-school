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
import { reviewCount } from '../shared/review-data';

/**
 * Вклад отзывов в «Мои задачи» (место «вид дела», ключ — вид дела студента
 * «Отзывы после потока»): учёба в потоке закончилась итогом или уходом, окно
 * отзывов открыто, а написано не всем адресатам. Дело о себе — без «о ком»
 * и «⏳ Ждёт». Читает свои живые окна (`getMyCampaigns`) и название потока.
 * Сведения — кому писать и кто увидит, сколько написано, срок окна; адресат
 * один (ментор) — текст про отзыв ментору. «✍️ Написать отзывы» — окно
 * отзывов (сторис `writeFateReviews`). Дело уходит, когда написано всем или
 * окно закрылось.
 */
export const SubjectReviewsTaskPlugDef = PlugDef.define({
  name: 'subjectReviewsTask',
  label: 'Отзывы после потока',
  description:
    'Дело «Моих задач»: учёба студента в потоке закончилась, окно отзывов открыто — написать отзывы ментору и тем, кто учился рядом.',
  socket: TaskKindSocketDef,
  key: PEER_REVIEW_TASK_KINDS.subjectReviews,
  reads: [GetMyCampaignsUcDef, GetStreamUcDef],
  data: v.object({
    campaignId: F.uuid('окна отзывов — адрес окна'),
    streamTitle: v.pipe(v.string(), v.description('Название потока')),
    endingLine: v.pipe(
      v.string(),
      v.description(
        'Первая строка: чем кончилась учёба — «закончилась: модуль …», «Ты покинул учёбу…», «Ты перестал учиться…»',
      ),
    ),
    askLine: v.pipe(
      v.string(),
      v.description(
        'Кому писать и кто увидит: адресатов несколько — ментору и соученикам, один — ментору',
      ),
    ),
    done: reviewCount('Написано отзывов в окне'),
    total: reviewCount('Адресатов в окне'),
    daysLeft: reviewCount('Остаток окна в днях'),
    noticeLine: v.pipe(
      v.string(),
      v.description(
        'Строка «Нового дела»: «напиши отзывы» или «напиши отзыв ментору» и срок окна',
      ),
    ),
  }),
  texts: {
    title: '{endingLine}',
    lines: ['{askLine}'],
    facts: [
      '✍️ Написано: {done} из {total}',
      '📅 Окно закроется через {daysLeft} дн.',
    ],
    notice: '{noticeLine}',
  },
  variants: {
    write: {
      label: '✍️ Написать отзывы',
      description:
        'Открывает окно отзывов (сторис `writeFateReviews`): кому можно написать и сколько уже написано; после записи — назад в окно с заметкой.',
      hint: 'Выбрать, кому написать отзыв',
      effect: 'откроется список, кому можно написать',
      // Переход в свой модуль — на экран `start` сторис `writeFateReviews`.
      to: (): readonly AnyScreenDef[] => [ReviewCampaignScreenDef],
    },
  },
});
