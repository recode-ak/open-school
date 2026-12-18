import { RETURN_REQUEST_TEXTS, ReturnRequestConfirmScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/**
 * Подтверждение просьбы вернуться в беседе (SC-4 п. 2): вопрос и что будет;
 * кнопки — действия экрана.
 */
export const ReturnRequestConfirmView = ScreenPresenter.of(
  ReturnRequestConfirmScreenDef,
  {
    render: (_, kit) =>
      kit.message(
        new TextBuilder()
          .bold(RETURN_REQUEST_TEXTS.confirmTitle)
          .line()
          .text(RETURN_REQUEST_TEXTS.confirmText)
          .build(),
      ),
  },
);
