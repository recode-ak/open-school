import {
  GetMyCampaignsUcDef,
  PeerReviewTaskRefs,
} from '@o-scl/domain/peer-review/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { type MentorReviewTaskPlugDef, ReviewInputScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import {
  PlugCode,
  type PlugGoes,
  type PlugLoadContext,
  type PlugLoaded,
} from 'dmg-ui';
import * as v from 'valibot';
import { FateEnding } from '../shared/fate-ending';

type Plug = typeof MentorReviewTaskPlugDef;

/** Имя подопечного, когда профиля нет. */
const NO_NAME = 'Студент';

/**
 * Код дела ментора «Отзыв о подопечном» в «Моих задачах»: `refs` задачи — по
 * схеме вида; окно — среди своих живых окон потока задачи (`getMyCampaigns`,
 * только свои): карточка окна с ролью ментора и неписаным отзывом — показ;
 * отзыв написан, окна среди моих нет (закрыто или чужое), роль не ментор,
 * гость — дела нет; прочий отказ и отказ `getStream` — бросок: экран задач
 * отказывает целиком. Имя подопечного — одно `getUsersByIds` (нет или отказ —
 * «Студент»). О ком — подопечный; «⏳ Ждёт» нет. Чем кончилась учёба —
 * признак снимка окна (`FateEnding`), строку выбирает Def. «✍️ Написать отзыв» — ввод отзыва подопечному.
 *
 * @see ./mentor-review-task.pcode.test.ts
 */
export class MentorReviewTaskPlugCode extends PlugCode<Plug> {
  override readonly go: PlugGoes<Plug> = {
    write: ({ data }) =>
      ReviewInputScreenDef.at({
        campaignId: data.campaignId,
        recipientId: data.subjectId,
      }),
  };

  override async load({
    given,
    read,
  }: PlugLoadContext<Plug>): Promise<PlugLoaded<Plug> | undefined> {
    const refs = v.safeParse(PeerReviewTaskRefs.mentorReview, given.refs);
    if (!refs.success) return undefined;
    const { campaignId, streamId, subjectId } = refs.output;
    const cards = await read(GetMyCampaignsUcDef, {
      filter: { scopeId: streamId },
    });
    if (!cards.ok) {
      const { code } = cards.error;
      if (code === CoreErrors.UNAUTHORIZED.code) return undefined;
      throw new Error(`mentorReviewTask: отказ чтения окон ${code}`);
    }
    const card = cards.value.find(
      (one) => one.campaignId === campaignId && one.myRole === 'mentor',
    );
    if (card === undefined || card.progress.done >= card.progress.total) {
      return undefined;
    }
    const stream = await read(GetStreamUcDef, { streamId });
    if (!stream.ok) {
      throw new Error(
        `mentorReviewTask: отказ чтения потока ${stream.error.code}`,
      );
    }
    const users = await read(GetUsersByIdsUcDef, { userIds: [subjectId] });
    const name =
      (users.ok ? users.value.find((one) => one.uuid === subjectId) : undefined)
        ?.name ?? NO_NAME;
    const ending = FateEnding.of(card).kind();
    return {
      data: {
        campaignId,
        subjectId,
        name,
        streamTitle: stream.value.title,
        ...(ending === undefined ? {} : { ending }),
        daysLeft: card.daysLeft,
      },
      take: { who: subjectId },
    };
  }
}
