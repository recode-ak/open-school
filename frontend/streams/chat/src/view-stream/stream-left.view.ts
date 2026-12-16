import { DROP_STUDY_AFTER, StreamLeftScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/**
 * Прощание «🚪 Ты покинул учёбу» в беседе: поток по названию (нет названия —
 * без него) и хвост итога, как у дела «Учёба стоит»; две двери — карточка
 * потока и главное меню.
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
        .text(DROP_STUDY_AFTER)
        .build(),
    ),
});
