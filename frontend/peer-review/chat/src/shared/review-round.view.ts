import { LocalZone } from '@o-scl/kernel';
import { REVIEW_READERS, ReviewRoundScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, type ViewOption } from 'dmg-ui/chat-ui';
import { CampaignProfiles } from './campaign-profiles';
import { ReviewOptions } from './review-options';
import { ASK_WHO, FALLBACK_NAMES } from './review-texts';
import {
  AFTER_DONE_TEXT,
  BEFORE_DONE_TEXT,
  LATE_TEXTS,
  OLD_BUTTON_TEXT,
  SentText,
} from './round-texts';

type Round = NonNullable<DataOf<typeof ReviewRoundScreenDef>['campaign']>;

/**
 * Окно отзывов в беседе. До первого отзыва — кому писать, кто прочтёт и зачем
 * «Готово»; с записанным — что он ещё не ушёл; после «Готово» — когда откроется и
 * как исправить или снять.
 * У прежней кнопки «↩️ Мои отзывы» есть всегда, иначе — когда нет «Назад».
 */
export const ReviewRoundView = ScreenPresenter.of(ReviewRoundScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(ReviewRoundScreenDef.label);
    const { status, campaign: round } = data;
    if (status === 'missing') return kit.message(OLD_BUTTON_TEXT, kit.options);
    const options = ReviewOptions.of(kit.options).hubWithoutBack().list();
    if (status === 'closed' || status === 'returned') {
      return kit.message(LATE_TEXTS[status], options);
    }
    if (round === undefined) return kit.message(ReviewRoundScreenDef.label);

    const { timeZone } = context;
    const text = CampaignProfiles.of(round.context)
      .listHeader(new TextBuilder(), round.title)
      .paragraph();
    if (status !== 'open') {
      text.text(SentText.of(status, round.closesAt, timeZone)).paragraph();
      RoundText.written(text, round, LocalZone.of(timeZone));
      return kit.message(
        text.build(),
        options.map((option) => RoundText.sentOption(option, round)),
      );
    }
    const until = LocalZone.of(timeZone).formatDayTime(round.closesAt);
    if (round.done === 0) RoundText.invitation(text, round, until);
    else RoundText.draft(text, round, until);
    return kit.message(
      text.build(),
      options.map((option) => {
        if (option.kind !== 'row' || option.name !== 'open') return option;
        const one = round.recipients.find(
          ({ userId }) => userId === option.value,
        );
        return one
          ? { ...option, label: RoundText.recipient(round, one) }
          : option;
      }),
    );
  },
});

/** Слова открытого и отправленного окна. */
class RoundText {
  private constructor() {}

  static invitation(text: TextBuilder, round: Round, until: string): void {
    CampaignProfiles.of(round.context)
      .listIntro(
        text,
        round.myRole,
        round.subjectOutcome,
        round.subjectName,
        round.leftBy,
      )
      .paragraph()
      .text(
        `${REVIEW_READERS.many} Откроются они, когда ответят оба — и студент, и ментор, — или когда окно закроется: ${until}.`,
      )
      .paragraph()
      .text(
        'Когда всё написано — нажми «Готово». Без этого отзывы никто не увидит.',
      )
      .paragraph()
      .text(BEFORE_DONE_TEXT)
      .paragraph()
      .text(round.total > 1 ? `Можно написать не всем. ${ASK_WHO}` : ASK_WHO);
  }

  static draft(text: TextBuilder, round: Round, until: string): void {
    text
      .text(
        '📝 Отзыв записан, но ещё не отправлен. Когда закончишь — нажми «Готово».',
      )
      .paragraph()
      .text(`✍️ Написано: ${round.done} из ${round.total}`)
      .line()
      .text(`📅 Окно закроется: ${until}`)
      .paragraph()
      .text(BEFORE_DONE_TEXT);
    if (round.done < round.total) text.paragraph().text(ASK_WHO);
  }

  /** О ком человек написал, а о ком снял. */
  static written(text: TextBuilder, round: Round, zone: LocalZone): void {
    text.text(`✍️ Написано: ${round.done} из ${round.total}`);
    for (const one of round.recipients) {
      const { hasMyReview, takenBackAt } = one;
      const who = RoundText.recipient(round, one);
      if (hasMyReview) text.line().text(who);
      else if (takenBackAt !== undefined) {
        const day = LocalZone.longDay(zone.dayOf(takenBackAt));
        text.line().text(`🚫 ${who}, снят ${day}`);
      }
    }
    if (round.done > 0) text.paragraph().text(AFTER_DONE_TEXT);
  }

  /** «Исправить: Анна Ли» и «Снять» — парой; о ком отзыва нет — «Написать: …». */
  static sentOption(option: ViewOption, round: Round): ViewOption {
    if (option.kind !== 'row') return option;
    const one = round.recipients.find(({ userId }) => userId === option.value);
    if (!one) return option;
    const who = one.name ?? FALLBACK_NAMES[one.role];
    const isAgain = one.takenBackAt !== undefined;
    const labels: Readonly<Record<string, string>> = {
      revise: `✏️ Исправить: ${who}`,
      takeBack: '🚫 Снять',
      rewrite: `✍️ ${isAgain ? 'Написать заново' : 'Написать'}: ${who}`,
    };
    return { ...option, label: labels[option.name] ?? option.label };
  }

  static recipient(round: Round, one: Round['recipients'][number]): string {
    const role = CampaignProfiles.of(round.context).recipientLabel(
      one.role,
      round.myRole,
    );
    const who = one.name === undefined ? role : `${role} — ${one.name}`;
    return `${one.hasMyReview ? '✅ ' : ''}${who}`;
  }
}
