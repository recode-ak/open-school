import {
  NOT_RECEIVED,
  RETURN_REQUEST_TEXTS,
  ReturnRequestSentScreenDef,
} from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/**
 * «Просьба отправлена» в беседе (SC-4 п. 3): кто решает и что бот напишет,
 * поток по названию (нет названия — без строки, не ответил
 * сервис — `NOT_RECEIVED`); двери — действия экрана.
 */
export const ReturnRequestSentView = ScreenPresenter.of(
  ReturnRequestSentScreenDef,
  {
    render: ({ data }, kit) => {
      const text = new TextBuilder().bold(RETURN_REQUEST_TEXTS.sent);
      if (data?.streamTitle !== undefined) {
        text.paragraph().bold(`📚 «${data.streamTitle}»`);
      }
      if (data?.streamSilent) {
        text.paragraph().bold('📚 Поток:').text(` ${NOT_RECEIVED}`);
      }
      return kit.message(text.build());
    },
  },
);
