import {
  DROP_STUDY_AFTER,
  DROP_STUDY_AFTER_ENROLLING,
  StreamLeftScreenDef,
} from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/**
 * Прощание «🚪 Ты покинул учёбу» в беседе: поток по названию (нет названия —
 * без него) и хвост итога, как у дела «Учёба стоит»; поток в наборе — хвост
 * «запишись снова» без слов о прогрессе. Две двери — карточка потока и
 * главное меню.
 */
export const StreamLeftView = ScreenPresenter.of(StreamLeftScreenDef, {
  render: ({ data }, kit) =>
    kit.message(
      new TextBuilder()
        .bold(
          data?.streamTitle === undefined
            ? '🚪 Ты покинул учёбу.'
            : `🚪 Ты покинул учёбу в потоке «${data.streamTitle}».`,
        )
        .paragraph()
        .text(
          data?.isEnrolling === true
            ? DROP_STUDY_AFTER_ENROLLING
            : DROP_STUDY_AFTER,
        )
        .build(),
    ),
});
