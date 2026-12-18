import { LocalZone } from '@o-scl/kernel';
import { RETURN_REQUEST_TEXTS, ReturnRequestConfirmScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';
import { LeftLines } from '../shared/left-lines';

/**
 * Подтверждение просьбы вернуться в беседе (SC-4 п. 2): вопрос и что будет.
 * Просить не о чем (вход по старой кнопке сообщения) — состояние строкой
 * карточки: запись снова учится (отказ SC-4 п. 5), просьба ждёт (п. 4),
 * поток не идёт (п. 6). Кнопки — действия экрана.
 */
export const ReturnRequestConfirmView = ScreenPresenter.of(
  ReturnRequestConfirmScreenDef,
  {
    render: ({ data, context }, kit) => {
      if (data?.studying === true) {
        return kit.message(
          new TextBuilder().text(RETURN_REQUEST_TEXTS.studying).build(),
        );
      }
      if (data?.pendingAt !== undefined) {
        return kit.message(
          new TextBuilder()
            .text(
              LeftLines.pending(data.pendingAt, LocalZone.of(context.timeZone)),
            )
            .build(),
        );
      }
      if (data?.closed !== undefined) {
        return kit.message(
          new TextBuilder().text(LeftLines.closed(data.closed.how)).build(),
        );
      }
      return kit.message(
        new TextBuilder()
          .bold(RETURN_REQUEST_TEXTS.confirmTitle)
          .line()
          .text(RETURN_REQUEST_TEXTS.confirmText)
          .build(),
      );
    },
  },
);
