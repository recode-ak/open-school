import { STREAM_NEXT_TEXTS, StreamNextChosenScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';
import { NextChoiceTexts } from './next-choice-texts';

/**
 * Итог выбора «Что дальше?» в беседе: «✅ Выбор записан», поток, «Твой выбор»
 * и «Что дальше» — то же последствие, что под кнопкой на «Что дальше?». Без
 * выбора — поток и «выбор не найден». Автокнопки «Назад» нет: она вела бы в
 * уже сделанный выбор (принцип «Назад», `docs/product/path-principles.md`);
 * её место у «📋 К потоку» (пометка `back` в Def) — передумать можно с
 * карточки потока.
 */
export const StreamNextChosenView = ScreenPresenter.of(
  StreamNextChosenScreenDef,
  {
    render: ({ data }, kit) => {
      if (data === undefined) {
        return kit.message(StreamNextChosenScreenDef.label, kit.options);
      }
      const choice = data.choice;
      // Без выбора заголовок «записан» не ставится: записанного нет.
      const text = (
        choice === undefined
          ? new TextBuilder()
          : new TextBuilder().bold(StreamNextChosenScreenDef.label).line()
      )
        .bold('Поток:')
        .text(` «${data.streamTitle}»`);
      if (choice === undefined) {
        return kit.message(
          text.line().text(STREAM_NEXT_TEXTS.noChoice).build(),
          kit.options,
        );
      }
      text
        .line()
        .bold('Твой выбор:')
        .text(` «${STREAM_NEXT_TEXTS.preference[choice.preference]}»`)
        .paragraph()
        .bold('Что дальше:')
        .text(` ${NextChoiceTexts.of(choice).consequence(choice.preference)}`);
      return kit.message(text.build(), kit.options);
    },
  },
);
