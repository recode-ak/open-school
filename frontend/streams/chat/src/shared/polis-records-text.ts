import { POLIS_RECORD_TEXTS } from '@o-scl/ui';
import { TextBuilder } from 'dmg-ui/chat-ui';

/** Страница записей: заголовок, строки «шапка и слова», что сказать без них. */
type RecordsPage = {
  readonly title: string;
  readonly lines: readonly { readonly head: string; readonly body?: string }[];
  readonly empty: string;
  readonly page: number;
  readonly pages: number;
};

/**
 * Текст экранов с записями polis — у ментора и у студента один: заголовок, кому
 * записи видны, сами записи, «Страница k из n».
 */
export class PolisRecordsText {
  constructor(private readonly shown: RecordsPage) {}

  build() {
    const { title, lines, empty, page, pages } = this.shown;
    const text = new TextBuilder().bold(title);
    text.line().text(POLIS_RECORD_TEXTS.visible);
    if (lines.length === 0) text.paragraph().text(empty);
    for (const { head, body } of lines) {
      text.paragraph().text(head);
      if (body !== undefined) text.line().text(body);
    }
    if (pages > 1) text.paragraph().text(`Страница ${page + 1} из ${pages}`);
    return text.build();
  }
}
