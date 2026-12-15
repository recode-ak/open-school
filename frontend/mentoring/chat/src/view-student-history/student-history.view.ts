import { LocalZone } from '@o-scl/kernel';
import { StudentHistoryScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { CalendarDayText } from './calendar-day-text';
import { HistoryStepText } from './history-step-text';
import { WeekSummaryText } from './week-summary-text';

type View = DataOf<typeof StudentHistoryScreenDef>['view'];

/** Что показывает режим, словами: строка «Показано:». */
const VIEW_WORDS: Readonly<Record<View, string>> = {
  steps: 'по 10 шагов',
  day: 'по дням',
  week: 'по неделям',
};

/** Кто видит историю: она публична — человек знает, что о нём видно. */
const SEEN_BY_ALL = '👁 Историю шагов видят все в школе';

/**
 * «История шагов» в беседе: заголовок с именем студента и потоком,
 * «Показано:» с режимом, «Страница» при нескольких. Затем по режиму: шаги
 * свежими сверху — место, когда выдан и пройден, время на шаг (в режиме «по
 * дням» над ними строка дня, часть — когда день делится); или сводка недели.
 * Говорим фактами, без оценок. Последней строкой — кто видит историю.
 * Режимы и листание — рядами, возврат — по умолчанию.
 */
export const StudentHistoryView = ScreenPresenter.of(StudentHistoryScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(StudentHistoryScreenDef.label);
    const steps = new HistoryStepText(LocalZone.of(context.timeZone));
    const text = new TextBuilder()
      .bold(
        `${StudentHistoryScreenDef.label} — ${data.person === undefined ? 'студент' : data.person.name}`,
      )
      .line()
      .bold('Поток:')
      .text(` «${data.streamTitle}»`)
      .line()
      .bold('Показано:')
      .text(` ${VIEW_WORDS[data.view]}`);
    if (data.pages > 1) {
      text
        .line()
        .bold('Страница:')
        .text(` ${data.page + 1} из ${data.pages}`);
    }
    if (data.day !== undefined) {
      const part =
        data.day.parts > 1
          ? ` — часть ${data.day.part + 1} из ${data.day.parts}`
          : '';
      text
        .paragraph()
        .bold('День:')
        .text(` ${CalendarDayText.of(data.day.date).full()}${part}`);
    }
    if (data.week !== undefined) WeekSummaryText.appendTo(text, data.week);
    else if (data.steps.length === 0) {
      text.paragraph().text('Шагов пока не выдавали');
    }
    for (const step of data.steps) steps.appendTo(text, step);
    text.paragraph().text(SEEN_BY_ALL);
    return kit.message(
      text.build(),
      ViewRows.of(kit.options)
        .join('views', ['bySteps', 'byDay', 'byWeek'])
        .join('pages', ['prev', 'next']).options,
    );
  },
});
