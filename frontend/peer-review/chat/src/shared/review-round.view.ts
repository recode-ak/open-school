import { LocalZone } from '@o-scl/kernel';
import { NOT_NOW_TEXTS, ReviewRoundScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, type ViewOption } from 'dmg-ui/chat-ui';
import { CampaignProfiles } from './campaign-profiles';
import { ReviewOptions } from './review-options';
import { FALLBACK_NAMES } from './review-texts';
import { LATE_TEXTS, OLD_BUTTON_TEXT } from './round-texts';

type Round = NonNullable<DataOf<typeof ReviewRoundScreenDef>['campaign']>;
type Person = Round['written'][number];

/**
 * Окно отзывов в беседе: до первого отзыва — кому писать и до какого часа, потом —
 * короткий итог с кнопками «Редактировать» и «Написать».
 * У прежней кнопки «↩️ Мои отзывы» есть всегда, иначе — когда нет «Назад».
 */
export const ReviewRoundView = ScreenPresenter.of(ReviewRoundScreenDef, {
  caught: NOT_NOW_TEXTS,
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(ReviewRoundScreenDef.label);
    const { status, campaign: round } = data;
    if (status === 'missing') return kit.message(OLD_BUTTON_TEXT, kit.options);
    const options = ReviewOptions.of(kit.options).hubWithoutBack().list();
    if (status === 'closed' || status === 'returned') {
      return kit.message(LATE_TEXTS[status], options);
    }
    if (round === undefined) return kit.message(ReviewRoundScreenDef.label);

    const profile = CampaignProfiles.of(round.context);
    const text = profile.listHeader(new TextBuilder(), round.title).paragraph();
    if (status === 'open') {
      const { myRole, subjectOutcome, subjectName, leftBy } = round;
      const until = LocalZone.of(context.timeZone).formatDayTime(
        round.closesAt,
      );
      text
        .text(profile.hubCardText(myRole, subjectOutcome, subjectName, leftBy))
        .paragraph()
        .text(`📅 До ${until}`);
    } else if (round.written.length > 0) {
      text.text(`✍️ Написано: ${round.written.map(RoundRow.name).join(', ')}.`);
    } else {
      text.text('Отзывов пока нет. Написать можно и позже.');
    }
    return kit.message(
      text.build(),
      options.map((option) => RoundRow.option(option, round)),
    );
  },
});

/** Люди окна словами: в итоге и на кнопках. */
class RoundRow {
  private constructor() {}

  static name({ name, role }: Person): string {
    return name ?? FALLBACK_NAMES[role];
  }

  /** «Написать: Анна Ли», «Редактировать: Анна Ли». */
  static option(option: ViewOption, { written, unwritten }: Round): ViewOption {
    if (option.kind !== 'row') return option;
    const isOpen = option.name === 'open';
    const one = (isOpen ? unwritten : written).find(
      ({ userId }) => userId === option.value,
    );
    if (one === undefined) return option;
    const verb = isOpen ? '✍️ Написать' : '✏️ Редактировать';
    return { ...option, label: `${verb}: ${RoundRow.name(one)}` };
  }
}
