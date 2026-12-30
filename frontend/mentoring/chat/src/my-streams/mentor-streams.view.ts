import { StreamStatusMarks } from '@o-scl/fe-app';
import { MentorStreamsScreenDef, NOT_RECEIVED } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';

type Filter = DataOf<typeof MentorStreamsScreenDef>['filter'];

/** Что показывает фильтр, словами: строка «Показаны:». */
const FILTER_WORDS: Readonly<Record<Filter, string>> = {
  live: 'набор и идущие',
  completed: 'завершённые',
  archived: 'в архиве',
  all: 'все',
};

/** Пусто: потоков по фильтру нет; у «набор и идущие» и «все» — потоков у ментора нет вовсе. */
const EMPTY_WORDS: Readonly<Record<Filter, string>> = {
  live: 'Потоков, которые ты ведёшь, пока нет',
  completed: 'Завершённых потоков нет',
  archived: 'В архиве потоков нет',
  all: 'Потоков, которые ты ведёшь, пока нет',
};

/**
 * «Мои потоки» в беседе: заголовок, строка «Показаны:» с фильтром, «Страница»
 * при нескольких страницах и легенда значков статуса — или слова о том, что
 * потоков нет. Строки, фильтры и листание — варианты экрана: фильтры и
 * листание рядами, «Создать поток» (только ментору школы), «Написать отзывы»
 * и главное меню — отдельно.
 */
export const MentorStreamsView = ScreenPresenter.of(MentorStreamsScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(MentorStreamsScreenDef.label);
    const text = new TextBuilder()
      .bold(MentorStreamsScreenDef.label)
      .paragraph()
      .bold('Показаны:')
      .text(` ${FILTER_WORDS[data.filter]}`);
    if (data.pages > 1) {
      text
        .line()
        .bold('Страница:')
        .text(` ${data.page + 1} из ${data.pages}`);
    }
    text
      .paragraph()
      .text(
        data.streams.length === 0
          ? EMPTY_WORDS[data.filter]
          : StreamStatusMarks.legend(),
      );
    if (data.reviewsSilent) {
      text.paragraph().bold('✍️ Отзывы:').text(` ${NOT_RECEIVED}`);
    }
    return kit.message(
      text.build(),
      ViewRows.of(kit.options)
        .join('filter', ['live', 'completed', 'archived', 'all'])
        .join('pages', ['prev', 'next']).options,
    );
  },
});
