import { ReviewCampaignScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';
import { CampaignProfiles } from './campaign-profiles';
import { ReviewOptions } from './review-options';
import {
  ASK_WHO,
  READERS_MANY,
  READERS_WITH_MENTEE,
  WINDOW_CLOSED_TEXT,
} from './review-texts';

/**
 * Кампания отзывов в беседе: заголовок и вводный текст по паре «роль — исход»
 * (с тем, кто прочтёт), счёт написанного, срок окна и строки адресатов, подписанные ролью профиля. Кампании нет или
 * окно закрыто — отметка вместо данных; «↩️ Мои отзывы» — только без «Назад».
 */
export const ReviewCampaignView = ScreenPresenter.of(ReviewCampaignScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(ReviewCampaignScreenDef.label);
    const options = ReviewOptions.of(kit.options).hubWithoutBack().list();
    if (data.status === 'missing') {
      return kit.message('⚠️ Кампания не найдена.', options);
    }
    if (data.status === 'closed') {
      return kit.message(WINDOW_CLOSED_TEXT, options);
    }
    const campaign = data.campaign;
    if (campaign === undefined)
      return kit.message(ReviewCampaignScreenDef.label);
    const profile = CampaignProfiles.of(campaign.context);
    const text = profile.listHeader(new TextBuilder(), campaign.title);
    profile
      .listIntro(
        text.paragraph(),
        campaign.myRole,
        campaign.subjectOutcome,
        campaign.subjectName,
        campaign.leftBy,
      )
      .paragraph()
      .text(campaign.myRole === 'mentor' ? READERS_WITH_MENTEE : READERS_MANY)
      .paragraph()
      .text(`✍️ Написано: ${campaign.done} из ${campaign.total}`)
      .line()
      .text(`📅 Окно закроется через ${campaign.daysLeft} дн.`)
      .paragraph()
      .text(ASK_WHO);
    const rows = options.map((option) => {
      if (option.kind !== 'row' || option.name !== 'open') return option;
      const item = campaign.recipients.find(
        (recipient) => recipient.userId === option.value,
      );
      if (item === undefined) return option;
      const role = profile.recipientLabel(item.role, campaign.myRole);
      const who = item.name === undefined ? role : `${role} — ${item.name}`;
      return { ...option, label: `${item.hasMyReview ? '✅ ' : ''}${who}` };
    });
    return kit.message(text.build(), rows);
  },
});
