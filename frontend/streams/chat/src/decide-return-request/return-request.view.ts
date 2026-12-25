import { ContactLinks } from '@o-scl/fe-profile-chat/public';
import { LocalZone } from '@o-scl/kernel';
import { RETURN_DECISION_TEXTS, ReturnRequestScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';

type Data = DataOf<typeof ReturnRequestScreenDef>;

/** Имя без профиля — как в задаче просьбы и списке заявок. */
const NO_NAME = 'Студент';

/** Подстановка `{ключ}` шаблона текстов решения. */
const fill = (
  template: string,
  values: Readonly<Record<string, string | number>>,
): string =>
  template.replace(/\{([\w.]+)\}/g, (_, key: string) => String(values[key]));

/**
 * Сведения просьбы построчно: как и когда ушёл, прошлый отказ, прогресс, кто
 * (ник ссылкой; профиля нет — строки нет) и сколько ждёт по зоне места.
 */
const appendFacts = (text: TextBuilder, data: Data, zone: LocalZone): void => {
  const lines: string[] = [];
  if (data.left !== undefined) {
    lines.push(
      fill(RETURN_DECISION_TEXTS.left[data.left.how], {
        'left.day': zone.formatShortDate(data.left.at),
      }),
    );
  }
  if (data.lastDecline !== undefined) {
    lines.push(
      fill(RETURN_DECISION_TEXTS.lastDecline, {
        'lastDecline.day': zone.formatShortDate(data.lastDecline.at),
        'lastDecline.reason': data.lastDecline.reason,
      }),
    );
  }
  if (data.progress !== undefined) {
    lines.push(
      fill(RETURN_DECISION_TEXTS.progress, {
        'progress.completed': data.progress.completed,
        'progress.total': data.progress.total,
      }),
    );
  }
  lines.forEach((line, at) => {
    if (at > 0) text.line();
    text.text(line);
  });
  if (data.person !== undefined) {
    if (lines.length > 0) text.line();
    text.bold('👤 Кто:').text(` ${data.person.name}`);
    const contact = ContactLinks.of(data.person);
    if (contact.hasNick) {
      text.line();
      contact.appendNick(text);
    }
  }
  if (data.waiting !== undefined) {
    text
      .line()
      .bold('⏳ Ждёт:')
      .text(
        data.waiting.days === 0
          ? ' с сегодня'
          : ` ${data.waiting.days} дн., с ${zone.formatShortDate(data.waiting.since)}`,
      );
  }
};

/**
 * Экран просьбы вернуться в беседе (SC-5 п. 2, 5): те же строки, что у задачи
 * «Моих задач», — что случилось, что значит решение, сведения одним блоком,
 * строки решений «подпись — что будет»; решённая просьба — заголовок и итог.
 * Кнопки — действия экрана, «Принять» и «Отклонить» — одним рядом.
 */
export const ReturnRequestView = ScreenPresenter.of(ReturnRequestScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(ReturnRequestScreenDef.label);
    if (!data.pending) {
      return kit.message(
        new TextBuilder()
          .bold(ReturnRequestScreenDef.label)
          .paragraph()
          .text(RETURN_DECISION_TEXTS.decided)
          .build(),
        kit.options,
      );
    }
    const text = new TextBuilder()
      .bold(
        fill(RETURN_DECISION_TEXTS.title, {
          name: data.person?.name ?? NO_NAME,
          streamTitle: data.streamTitle,
        }),
      )
      .paragraph()
      .text(RETURN_DECISION_TEXTS.line)
      .paragraph();
    appendFacts(text, data, LocalZone.of(context.timeZone));
    text
      .paragraph()
      .text(
        `${ReturnRequestScreenDef.actions.approve.label} — ${RETURN_DECISION_TEXTS.approveEffect}`,
      )
      .line()
      .text(
        `${ReturnRequestScreenDef.actions.decline.label} — ${RETURN_DECISION_TEXTS.declineEffect}`,
      );
    return kit.message(
      text.build(),
      ViewRows.of(kit.options).join('decide', ['approve', 'decline']).options,
    );
  },
});
