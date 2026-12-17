import {
  GetMyCampaignsUcDef,
  PeerReviewTaskRefs,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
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

/** Строка «кому писать» по числу адресатов: несколько — и соученикам, один — ментору. */
const ASK = {
  many: 'Напиши ментору и тем, кто учился с тобой, что было полезно и что мешало. Отзывы открыты: их увидят адресат и все, кто откроет его профиль.',
  one: 'Напиши ментору, что было полезно и что мешало. Отзыв открыт: его увидят ментор и все, кто откроет его профиль.',
} as const;

/**
 * Код дела студента «Отзывы после потока» в «Моих задачах»: `refs` задачи — по
 * схеме вида; окно — среди своих живых окон потока задачи (`getMyCampaigns`,
 * только свои): карточка окна с ролью субъекта, где написано не всем, —
 * показ; написано всем, окна среди моих нет (закрыто или чужое), роль не
 * субъект, гость — дела нет; прочий отказ и отказ `getStream` — бросок.
 * Дело о себе — без «о ком» и «⏳ Ждёт». Первая строка — чем кончилась учёба
 * (`FateEnding`); строки «кому писать» и «Нового дела» — по числу адресатов.
 * «✍️ Написать отзывы» — окно отзывов.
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
      throw new Error(`subjectReviewsTask: отказ чтения окон ${code}`);
    }
    const card = cards.value.find(
      (one) => one.campaignId === campaignId && one.myRole === 'subject',
    );
    if (card === undefined) return undefined;
    const { done, total } = card.progress;
    if (done >= total) return undefined;
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) {
      throw new Error(
        `subjectReviewsTask: отказ чтения потока ${stream.error.code}`,
      );
    }
    const streamTitle = stream.value.title;
    const { daysLeft } = card;
    const ask = total > 1 ? 'напиши отзывы' : 'напиши отзыв ментору';
    return {
      data: {
        campaignId,
        streamTitle,
        endingLine: FateEnding.of(card).studentLine(streamTitle),
        askLine: total > 1 ? ASK.many : ASK.one,
        done,
        total,
        daysLeft,
        noticeLine: `учёба в потоке «${streamTitle}» закончилась — ${ask}, окно открыто ${daysLeft} дн`,
      },
      take: {},
    };
  }
}
