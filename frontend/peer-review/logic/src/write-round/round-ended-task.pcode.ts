import { GetMyAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { People, Silence } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import {
  NOT_RECEIVED,
  ReviewRoundsScreenDef,
  ReviewWordsScreenDef,
  type RoundEndedTaskPlugDef,
  type RoundLeftTaskPlugDef,
} from '@o-scl/ui';
import { CoreErrors, F } from 'dmg-core';
import {
  type PlugAnswer,
  PlugCode,
  type PlugGoes,
  type PlugLoadContext,
} from 'dmg-ui';
import * as v from 'valibot';
import { FateEnding } from '../shared/fate-ending';
import { ReviewAnswer } from '../shared/review-answer';

type Plug = typeof RoundEndedTaskPlugDef | typeof RoundLeftTaskPlugDef;
type Read = PlugLoadContext<Plug>['read'];

/** Что карточка берёт из `refs` дела: их кладёт polis вместе с кругом. */
const TaskRefs = v.object({
  askedId: F.uuid('строки спрошенного'),
  streamId: F.uuid('потока'),
  subjectId: F.uuid('студента, о чьей учёбе круг'),
});
type Refs = v.InferOutput<typeof TaskRefs>;

/** Имя студента, когда профиля нет. */
const NO_NAME = 'Студент';

/**
 * Код окна отзывов в «На мне» — один на оба вида дела и на обоих, кто пишет.
 * Ведёт сразу на ввод отзыва о том, о ком пишут первым. Ответ закончен, окно
 * закрыто или чужое — дела нет. Молчит polis или потоки — дело остаётся, а вместо
 * сведений сказано, что их нет: без polis ведёт в «Мои отзывы».
 *
 * @see ./round-ended-task.pcode.test.ts
 */
export class RoundEndedTaskPlugCode extends PlugCode<Plug> {
  override readonly go: PlugGoes<Plug> = {
    write: ({ data: { askedId: campaignId, firstId: recipientId } }) =>
      recipientId === undefined
        ? ReviewRoundsScreenDef.at({ page: 0 })
        : ReviewWordsScreenDef.at({ campaignId, recipientId }),
  };

  override async load(asked: PlugLoadContext<Plug>): Promise<PlugAnswer<Plug>> {
    const { given, read } = asked;
    const refs = v.safeParse(TaskRefs, given.refs);
    if (!refs.success) return undefined;
    const { askedId, streamId } = refs.output;
    const [mine, stream] = await Promise.all([
      read(GetMyAnswerUcDef, { askedId }),
      read(GetStreamUcDef, { streamId }),
    ]);
    if (!mine.ok && !Silence.is(mine.error)) {
      const isGone =
        ReviewAnswer.isAbsent(mine.error) ||
        mine.error.code === CoreErrors.UNAUTHORIZED.code;
      return isGone ? undefined : mine;
    }
    const answer = mine.ok ? ReviewAnswer.of(mine.value) : undefined;
    if (mine.ok && answer?.status !== 'open') return undefined;
    if (!stream.ok && !Silence.is(stream.error)) return stream;
    const streamTitle = stream.ok ? stream.value.title : NOT_RECEIVED;
    if (!answer) return { data: { askedId, streamTitle }, take: {} };

    const { timeZone } =
      (asked.host === 'screen' ? asked.context : asked.place) ?? {};
    const { first, facts, myRole } = answer;
    const ending = FateEnding.of(facts.refs).kind();
    const name =
      myRole === 'mentor'
        ? await this.nameOf(refs.output.subjectId, read)
        : undefined;
    return {
      data: {
        ...{ askedId, streamTitle, whom: this.whomOf(answer) },
        ...(first && { firstId: first.personId }),
        heading: ending ? (`${myRole}_${ending}` as const) : myRole,
        ...(name !== undefined && { name }),
        ...(timeZone && {
          until: LocalZone.of(timeZone).formatDayTime(facts.closesAt),
        }),
      },
      take: myRole === 'mentor' ? { who: refs.output.subjectId } : {},
    };
  }

  private whomOf({ myRole, recipients }: ReviewAnswer) {
    if (myRole === 'mentor') return 'student';
    return recipients.length > 1 ? 'everyone' : 'mentor';
  }

  private async nameOf(id: Refs['subjectId'], read: Read): Promise<string> {
    return (await People.readOrNone(read, [id])).nameOf(id) ?? NO_NAME;
  }
}
