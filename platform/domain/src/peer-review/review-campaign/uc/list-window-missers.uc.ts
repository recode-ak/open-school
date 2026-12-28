import { TaskKind } from '@o-scl/domain/task/contract';
import { allowAll, F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { ReviewCampaignArDef } from '../review-campaign.ar';

/**
 * Получатели сообщения о закрытом окне отзывов (SC-6, шаг 3, В4-A): задача
 * окна закрыта «истекло» (`task.task-mark.expired`), а исполнитель написал не
 * всем — он. Решает вопрос `ReviewCampaignAr.missedBy`, окно не пишется:
 * сообщения ментору и субъекту одного окна независимы (ревью Ф2, V1). Вид
 * задачи не отзывов, окна нет или написано всё — пусто. Выход — массив
 * объектов: так его читают получатели `from: 'query'` в `dmg-ui`.
 * `allowAll`: вызывает только система.
 */
export const ListWindowMissersUcDef = UseCaseDef.define({
  name: 'listWindowMissers',
  label: 'Кому сказать о закрытом окне',
  description:
    'Исполнитель задачи окна отзывов, закрытого сроком, если он написал не всем своим адресатам; задача другого вида или написано всё — пусто.',
  type: 'query',
  aggregate: ReviewCampaignArDef,
  callers: ['system'],
  policy: allowAll,
  input: v.object({
    kind: TaskKind,
    refs: v.pipe(
      v.record(v.string(), v.string()),
      v.description('Ссылки задачи: у задач окна — campaignId'),
    ),
    executorId: F.uuid('исполнителя задачи'),
  }),
  output: v.pipe(
    v.array(
      v.object({
        userId: v.pipe(
          F.uuid('получателя'),
          v.description('Автор окна, который написал не всем'),
        ),
      }),
    ),
    v.description('Не написавший; написано всё или чужой вид — пусто'),
  ),
  errors: [],
});
