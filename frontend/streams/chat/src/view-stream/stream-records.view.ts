import { LocalZone } from '@o-scl/kernel';
import { POLIS_RECORD_TEXTS, StreamRecordsScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, ViewRows } from 'dmg-ui/chat-ui';
import { PolisRecordsText } from '../shared/polis-records-text';

type Line = DataOf<typeof StreamRecordsScreenDef>['records'][number];

/** Кто записал итог дня: автора у него нет, это школа. */
const SCHOOL = 'Итог дня школы';
/** Автор-человек, у которого polis не знает имени. */
const NO_NAME = 'Без имени';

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
    line.dayTotal ? SCHOOL : (line.author ?? NO_NAME),
    KINDS[line.kind],
    line.state === 'erasing' ? POLIS_RECORD_TEXTS.erasing : undefined,
  ]
    .filter((part) => part !== undefined)
    .join(' · ');
  if (line.state === 'erased') return { head, body: POLIS_RECORD_TEXTS.erased };
  if (line.state === 'hidden') return { head, body: 'скрыл автор' };
  return { head, body: line.text };
};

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
