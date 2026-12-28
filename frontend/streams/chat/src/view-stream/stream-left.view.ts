import {
  DROP_STUDY_AFTER,
  DROP_STUDY_AFTER_ENROLLING,
  GROUP_LEAVE_LINE,
  NOT_RECEIVED,
  StreamLeftScreenDef,
} from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/**
 * Хвост, когда сервис о потоке промолчал: набор ли это, неизвестно, поэтому о
 * прогрессе ни слова (в наборе его нет), а как вернуться — скажет карточка.
 */
const TAIL_SILENT = {
  kept: DROP_STUDY_AFTER_ENROLLING.kept,
  back: 'Как вернуться — на карточке потока.',
} as const;

/** Прощание по данным экрана. */
class LeftText {
  constructor(private readonly data: DataOf<typeof StreamLeftScreenDef>) {}

  get head(): string {
    const { streamTitle, streamSilent } = this.data;
    if (streamSilent) return `🚪 Ты покинул учёбу. Поток: ${NOT_RECEIVED}`;
    return streamTitle === undefined
      ? '🚪 Ты покинул учёбу.'
      : `🚪 Ты покинул учёбу в потоке «${streamTitle}».`;
  }

  get tail(): string[] {
    const { leavesGroup, groupSilent } = this.data;
    const { kept, back } = this.after;
    return [
      leavesGroup ? `${kept} ${GROUP_LEAVE_LINE}` : kept,
      ...(groupSilent ? [`Группа студентов школы: ${NOT_RECEIVED}`] : []),
      back,
    ];
  }

  private get after() {
    if (this.data.streamSilent) return TAIL_SILENT;
    return this.data.isEnrolling
      ? DROP_STUDY_AFTER_ENROLLING
      : DROP_STUDY_AFTER;
  }
}

/**
 * Прощание «🚪 Ты покинул учёбу» в беседе: поток по названию (нет названия —
 * без него) и хвост итога, как у задачи «Учёба стоит»; поток в наборе — хвост
 * «запишись снова» без слов о прогрессе. Основания остаться в группе нет —
 * строка о группе после первой части хвоста (SC-1); «как вернуться» — своей
 * строкой. О чём сервис не ответил — `NOT_RECEIVED`. Две двери — карточка
 * потока и главное меню.
 */
export const StreamLeftView = ScreenPresenter.of(StreamLeftScreenDef, {
  render: ({ data }, kit) => {
    const left = new LeftText(data ?? {});
    return kit.message(
      new TextBuilder()
        .bold(left.head)
        .paragraph()
        .text(left.tail.join('\n'))
        .build(),
    );
  },
});
