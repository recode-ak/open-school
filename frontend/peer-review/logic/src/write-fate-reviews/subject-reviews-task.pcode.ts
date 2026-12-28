import {
  GetMyCampaignsUcDef,
  PeerReviewTaskRefs,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { ServiceSilent } from '@o-scl/fe-app';
import {
  ReviewCampaignScreenDef,
  type SubjectReviewsTaskPlugDef,
} from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  PlugCode,
  type PlugGoes,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';
import { FateEnding } from '../shared/fate-ending';

type Plug = typeof SubjectReviewsTaskPlugDef;

/**
 * Код задачи студента «Отзывы после потока» в «Моих задачах»: `refs` задачи — по
 * схеме вида; окно — среди своих живых окон потока задачи (`getMyCampaigns`,
 * только свои): карточка окна с ролью субъекта, где написано не всем, —
 * показ; написано всем, окна среди моих нет (закрыто или чужое), роль не
 * субъект, гость — задачи нет; прочий отказ и отказ `getStream` — бросок.
 * Задача о себе — без «о ком» и «⏳ Ждёт». Признак первой строки — чем
 * кончилась учёба (`FateEnding`); строки «кому писать» и «Новой задачи» Def
 * выбирает по числу адресатов.
 * «✍️ Написать отзыв» — окно отзывов.
 *
 * @see ./subject-reviews-task.pcode.test.ts
 */
export class SubjectReviewsTaskPlugCode extends PlugCode<Plug> {
  override readonly go: PlugGoes<Plug> = {
    write: ({ data }) =>
      ReviewCampaignScreenDef.at({ campaignId: data.campaignId }),
  };

  override async load({
    given,
    read,
  }: PlugLoadContext<Plug>): Promise<PlugLoaded<Plug> | undefined> {
    const refs = v.safeParse(PeerReviewTaskRefs.subjectReviews, given.refs);
    if (!refs.success) return undefined;
    const { campaignId, streamId } = refs.output;
    const cards = await read(GetMyCampaignsUcDef, {
      filter: { scopeId: streamId },
    });
    if (!cards.ok) {
      const { code } = cards.error;
      if (code === CoreErrors.UNAUTHORIZED.code) return undefined;
      throw ServiceSilent.faultOf(
        cards.error,
        'subjectReviewsTask: отказ чтения окон',
      );
    }
    const card = cards.value.find(
      (one) => one.campaignId === campaignId && one.myRole === 'subject',
    );
    if (card === undefined) return undefined;
    const { done, total } = card.progress;
    if (done >= total) return undefined;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) {
      throw ServiceSilent.faultOf(
        stream.error,
        'subjectReviewsTask: отказ чтения потока',
      );
    }
    const ending = FateEnding.of(card).kind();
    return {
      data: {
        campaignId,
        streamTitle: stream.value.title,
        ...(ending === undefined ? {} : { ending }),
        done,
        total,
        daysLeft: card.daysLeft,
      },
      take: {},
    };
  }
}
