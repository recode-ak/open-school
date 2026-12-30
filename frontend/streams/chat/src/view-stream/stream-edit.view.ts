import { STREAM_UNSURE_TEXTS, StreamEditScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/** Что правит каждая форма — строки «подпись: значение». */
const WHAT = {
  description:
    'название, место, описание, цель, результат, правила, аудитория и «Дополнительно».',
  start: 'пока идёт набор.',
  key: 'пока поток идёт.',
  idleTerm: 'пока поток не завершён.',
} as const;

/**
 * Правка потока в беседе: заголовок с названием потока и что правит каждая
 * форма — «Описание», «Дата старта», «Кодовое слово» и «Срок без занятий».
 * Формы и «⬅️ К потоку» — действия экрана; отключённую форму с причиной
 * рисует беседа. Ответ правки потерян — свой текст: значений здесь не видно.
 */
export const StreamEditView = ScreenPresenter.of(StreamEditScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(StreamEditScreenDef.label);
    const text = new TextBuilder()
      .bold(`${StreamEditScreenDef.label} «${data.title}»`)
      .paragraph()
      .bold('Описание:')
      .text(` ${WHAT.description}`)
      .line()
      .bold('Дата старта:')
      .text(` ${WHAT.start}`)
      .line()
      .bold('Кодовое слово:')
      .text(` ${WHAT.key}`)
      .line()
      .bold('Срок без занятий:')
      .text(` ${WHAT.idleTerm}`);
    return kit.message(text.build());
  },
  caught: STREAM_UNSURE_TEXTS.edited,
});
