import {
  DROP_STUDY_AFTER,
  DROP_STUDY_AFTER_ENROLLING,
  GROUP_LEAVE_LINE,
  StreamLeftScreenDef,
} from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/**
 * Прощание «🚪 Ты покинул учёбу» в беседе: поток по названию (нет названия —
 * без него) и хвост итога, как у задачи «Учёба стоит»; поток в наборе — хвост
 * «запишись снова» без слов о прогрессе. Основания остаться в группе нет —
 * строка о группе после первой части хвоста (SC-1); «как вернуться» — своей
 * строкой. Две двери — карточка потока и главное меню.
 */
export const StreamLeftView = ScreenPresenter.of(StreamLeftScreenDef, {
  render: ({ data }, kit) => {
    const tail =
      data?.isEnrolling === true
        ? DROP_STUDY_AFTER_ENROLLING
        : DROP_STUDY_AFTER;
    return kit.message(
      new TextBuilder()
        .bold(
          data?.streamTitle === undefined
            ? '🚪 Ты покинул учёбу.'
            : `🚪 Ты покинул учёбу в потоке «${data.streamTitle}».`,
        )
        .paragraph()
        .text(
          data?.leavesGroup === true
            ? `${tail.kept} ${GROUP_LEAVE_LINE}`
            : tail.kept,
        )
        .line()
        .text(tail.back)
        .build(),
    );
  },
});
