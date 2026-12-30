import { LocalZone } from '@o-scl/kernel';
import { ReviewRoundsScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { CampaignProfiles } from '../shared/campaign-profiles';
import { HUB_ABOUT, NO_WINDOWS_TEXT } from '../shared/review-texts';
import { READERS_ANY } from '../shared/round-texts';

/** Между карточками. */
const SEPARATOR = '──────────────';

/**
 * «Мои отзывы» в беседе: о чьей учёбе окно и отправлено ли. У отправленного
 * приглашения писать нет.
 */
export const ReviewRoundsView = ScreenPresenter.of(ReviewRoundsScreenDef, {
  render: ({ data, context }, kit) => {
    const { label: heading } = ReviewRoundsScreenDef;
    if (data === undefined) return kit.message(heading);
    if (data.cards.length === 0) {
      return kit.message(NO_WINDOWS_TEXT, kit.options);
    }
    const zone = LocalZone.of(context.timeZone);
    const text = new TextBuilder()
      .bold(heading)
      .paragraph()
      .text(`${HUB_ABOUT} ${READERS_ANY}`);
    for (const [index, card] of data.cards.entries()) {
      const profile = CampaignProfiles.of(card.context);
      text.paragraph();
      if (index > 0) text.text(SEPARATOR).line();
      text.text(`${card.no}. `).bold(profile.hubCardTitle(card.title)).line();
      if (card.sent) {
        if (card.subjectName) text.text(`🎓 ${card.subjectName}`).line();
        text.text('✅ отправлено');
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
        .text(`📅 ещё не отправлено — до ${zone.formatDayTime(card.closesAt)}`);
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
      return { ...option, label: `${card.sent ? '✅ ' : ''}${label}` };
    });
    return kit.message(
      text.build(),
      ViewRows.of(options).join('pages', ['prev', 'next']).options,
    );
  },
});
