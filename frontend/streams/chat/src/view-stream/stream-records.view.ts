import { LocalZone } from '@o-scl/kernel';
import { POLIS_RECORD_TEXTS, StreamRecordsScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, ViewRows } from 'dmg-ui/chat-ui';
import { PolisRecordsText } from '../shared/polis-records-text';

type Line = DataOf<typeof StreamRecordsScreenDef>['records'][number];

/** Кто записал итог дня: автора у него нет, это школа. */
const SCHOOL = 'Итог дня школы';

/**
 * Запись: строка «день · кто[ · ждёт стирания]» и слова под ней; у стёртой —
 * слова об этом. Свободная функция — локальная форма текста вида, состояния нет.
 */
const lineText = ({ day, author = SCHOOL, state, text }: Line) => ({
  head: [
    LocalZone.shortDay(day),
    author,
    ...(state === 'erasing' ? [POLIS_RECORD_TEXTS.erasing] : []),
  ].join(' · '),
  body: state === 'erased' ? POLIS_RECORD_TEXTS.erased : text,
});

/**
 * «Записи в polis» в беседе: заголовок с названием потока, кому записи видны,
 * сами записи, «Страница k из n». Кнопки «Стереть» — действия строки, вид их
 * не рисует.
 */
export const StreamRecordsView = ScreenPresenter.of(StreamRecordsScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(StreamRecordsScreenDef.label);
    const text = new PolisRecordsText({
      title: `${StreamRecordsScreenDef.label} — «${data.streamTitle}»`,
      lines: data.records.map(lineText),
      empty: 'За год ничего не записано.',
      page: data.page,
      pages: data.pages,
    });
    return kit.message(
      text.build(),
      ViewRows.of(kit.options).join('pages', ['prev', 'next']).options,
    );
  },
});
