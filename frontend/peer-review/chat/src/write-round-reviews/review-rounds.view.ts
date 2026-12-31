import { LocalZone } from '@o-scl/kernel';
import { NOT_NOW_TEXTS, ReviewRoundsScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { CampaignProfiles } from '../shared/campaign-profiles';
import { HUB_ABOUT, NO_WINDOWS_TEXT } from '../shared/review-texts';

/** Между карточками. */
const SEPARATOR = '──────────────';

/**
 * «Мои отзывы» в беседе: о чьей учёбе окно и до какого часа. Кто ответил, того
 * писать не зовут.
 */
export const ReviewRoundsView = ScreenPresenter.of(ReviewRoundsScreenDef, {
  caught: NOT_NOW_TEXTS,
  render: ({ data, context }, kit) => {
    const { label: heading } = ReviewRoundsScreenDef;
    if (data === undefined) return kit.message(heading);
    if (data.cards.length === 0) {
      return kit.message(NO_WINDOWS_TEXT, kit.options);
    }
    const zone = LocalZone.of(context.timeZone);
    const text = new TextBuilder().bold(heading).paragraph().text(HUB_ABOUT);
    for (const [index, card] of data.cards.entries()) {
      const profile = CampaignProfiles.of(card.context);
      text.paragraph();
      if (index > 0) text.text(SEPARATOR).line();
      text.text(`${card.no}. `).bold(profile.hubCardTitle(card.title)).line();
      if (card.finished) {
        if (card.subjectName) text.text(`🎓 ${card.subjectName}`).line();
        text.text('✅ готово');
        continue;
      }
      text
        .text(
          profile.hubCardText(
            card.myRole,
            card.subjectOutcome,
            card.subjectName,
            card.leftBy,
          ),
        )
        .line()
        .text(`📅 до ${zone.formatDayTime(card.closesAt)}`);
    }
    const options = kit.options.map((option) => {
      if (option.kind !== 'row' || option.name !== 'open') return option;
      const card = data.cards.find((item) => item.campaignId === option.value);
      if (card === undefined) return option;
      const profile = CampaignProfiles.of(card.context);
      const label =
        card.myRole === 'mentor'
          ? profile.hubMentorLabel(card.no, card.subjectName)
          : profile.hubSubjectLabel(card.no, card.title);
      return { ...option, label: `${card.finished ? '✅ ' : ''}${label}` };
    });
    return kit.message(
      text.build(),
      ViewRows.of(options).join('pages', ['prev', 'next']).options,
    );
  },
});
