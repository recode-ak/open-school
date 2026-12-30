import { STREAM_UNSURE_TEXTS, StreamCreateScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/**
 * Форма нового потока в беседе: подпись говорит, что поля модуля поток берёт
 * сам, и называет три вопроса мастера. `hint` Def в сообщении не показывается,
 * поэтому фраза живёт здесь. Ответ потерян — свой текст: по этому экрану не видно,
 * создан ли поток.
 */
export const StreamCreateView = ScreenPresenter.of(StreamCreateScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(StreamCreateScreenDef.label);
    return kit.message(
      new TextBuilder()
        .bold(`📝 Новый поток по модулю «${data.moduleTitle}»`)
        .paragraph()
        .text(
          'Описание, цель, результат, правила, аудитория и «Дополнительно» возьмутся из модуля. Спрошу название, дату и время старта, место и кодовое слово.',
        )
        .build(),
    );
  },
  caught: STREAM_UNSURE_TEXTS.created,
});
