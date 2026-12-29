import { LocalZone } from '@o-scl/kernel';
import { POLIS_RECORD_TEXTS, StudentReportsScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, ViewRows } from 'dmg-ui/chat-ui';
import { PolisRecordsText } from '../shared/polis-records-text';

type Line = DataOf<typeof StudentReportsScreenDef>['records'][number];

/**
 * Запись: «день · проект[ · ждёт стирания]» и слова под ней; у стёртой — слова
 * об этом. Свободная функция — локальная форма текста вида, состояния нет.
 */
const lineText = ({ day, project, state, text }: Line) => ({
  head: [
    LocalZone.shortDay(day),
    project,
    ...(state === 'erasing' ? [POLIS_RECORD_TEXTS.erasing] : []),
  ].join(' · '),
  body: state === 'erased' ? POLIS_RECORD_TEXTS.erased : text,
});

/**
 * «Мои записи в polis» в беседе: страница записей и кнопки. «Стереть» —
 * действия строки, вид их не рисует.
 */
export const StudentReportsView = ScreenPresenter.of(StudentReportsScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(StudentReportsScreenDef.label);
    const text = new PolisRecordsText({
      title: `${StudentReportsScreenDef.label} — «${data.streamTitle}»`,
      lines: data.records.map(lineText),
      empty:
        'Записей пока нет. Школа пишет о дне, в котором пройдены шаги, следующей ночью.',
      page: data.page,
      pages: data.pages,
    });
    return kit.message(
      text.build(),
      ViewRows.of(kit.options).join('pages', ['prev', 'next']).options,
    );
  },
});
