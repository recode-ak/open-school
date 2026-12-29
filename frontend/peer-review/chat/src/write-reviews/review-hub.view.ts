import { REVIEW_WINDOW_DAYS } from '@o-scl/domain/peer-review/contract';
import { ReviewHubScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { CampaignProfiles } from '../shared/campaign-profiles';
import { READERS_MANY } from '../shared/review-texts';

/** Срок окна словами: «3 дня». */
const WINDOW_TERM = new Intl.NumberFormat('ru', {
  style: 'unit',
  unit: 'day',
  unitDisplay: 'long',
}).format(REVIEW_WINDOW_DAYS.streamFate);

/**
 * Окон нет: когда окно открывается — по итогу студента в потоке (завершил или
 * ушёл, в том числе по решению ментора), а не по закрытию потока.
 */
const EMPTY_TEXT = `⌛ Открытых окон отзывов нет — окно открывается на ${WINDOW_TERM}, когда студент завершает учёбу в потоке или уходит из него.`;

/** Между карточками хаба. */
const SEPARATOR = '──────────────';

/**
 * Хаб отзывов в беседе: шапка с тем, кто прочтёт отзывы, мини-карточки по
 * паре «роль — исход» со счётом написанного и сроком окна, строки окон; тексты профиля вида кампании. Строки подписаны
 * здесь: код отдаёт нейтральную подпись, ✅ — когда все отзывы написаны.
 * Возврат в меню — выход хаба, листание — свой адрес.
 */
export const ReviewHubView = ScreenPresenter.of(ReviewHubScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(ReviewHubScreenDef.label);
    if (data.cards.length === 0) {
      return kit.message(EMPTY_TEXT, kit.options);
    }
    const text = new TextBuilder()
      .bold('💬 Мои отзывы')
      .paragraph()
      .text(`Окна отзывов после учёбы в твоих потоках. ${READERS_MANY}`);
    for (const [index, card] of data.cards.entries()) {
      const profile = CampaignProfiles.of(card.context);
      text.paragraph();
      if (index > 0) text.text(SEPARATOR).line();
      text
        .text(`${card.no}. `)
        .bold(profile.hubCardTitle(card.title))
        .line()
        .text(
          profile.hubCardText(
            card.myRole,
            card.subjectOutcome,
            card.subjectName,
            card.leftBy,
          ),
        )
        .line()
        .text(`✍️ Написано: ${card.done} из ${card.total}`)
        .line()
        .text(`📅 Окно закроется через ${card.daysLeft} дн.`);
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
      return { ...option, label: `${card.reviewed ? '✅ ' : ''}${label}` };
    });
    return kit.message(
      text.build(),
      ViewRows.of(options).join('pages', ['prev', 'next']).options,
    );
  },
});
