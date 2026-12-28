import { LocalZone } from '@o-scl/kernel';
import { NOT_RECEIVED, StreamRecordsScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';

type Line = DataOf<typeof StreamRecordsScreenDef>['records'][number];

/** Кто записал, если автора нет: запись самой школы. */
const SCHOOL = 'Итог дня школы';

/** Слова вида записи; у отчёта вида не называем. */
const KINDS: Readonly<Record<Line['kind'], string | undefined>> = {
  report: undefined,
  task: 'задача',
  work: 'работа с агентом',
};

/**
 * Запись: строка «день · кто · вид[ · ждёт стирания]» и слова под ней; у
 * стёртой и скрытой — слова об этом. Свободная функция — локальная форма
 * текста вида, состояния нет.
 */
const lineText = (line: Line) => {
  const head = [
    LocalZone.shortDay(line.day),
    line.author ?? SCHOOL,
    KINDS[line.kind],
    line.state === 'erasing' ? 'ждёт стирания' : undefined,
  ]
    .filter((part) => part !== undefined)
    .join(' · ');
  if (line.state === 'erased') return { head, body: 'слова стёрты' };
  if (line.state === 'hidden') return { head, body: 'скрыл автор' };
  return { head, body: line.text };
};

/**
 * «Записи в polis» в беседе: заголовок с названием потока, записи, «Страница k
 * из n». polis молчит — `NOT_RECEIVED` вместо записей. Кнопки «Стереть» —
 * действия строки, вид их не рисует.
 */
export const StreamRecordsView = ScreenPresenter.of(StreamRecordsScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(StreamRecordsScreenDef.label);
    const text = new TextBuilder().bold(
      `${StreamRecordsScreenDef.label} — «${data.streamTitle}»`,
    );
    if (data.unknown) {
      text.paragraph().text(NOT_RECEIVED);
    } else if (data.records.length === 0) {
      text.paragraph().text('За год ничего не записано.');
    }
    for (const line of data.records) {
      const { head, body } = lineText(line);
      text.paragraph().text(head);
      if (body !== undefined) text.line().text(body);
    }
    if (data.pages > 1) {
      text.paragraph().text(`Страница ${data.page + 1} из ${data.pages}`);
    }
    return kit.message(
      text.build(),
      ViewRows.of(kit.options).join('pages', ['prev', 'next']).options,
    );
  },
});
