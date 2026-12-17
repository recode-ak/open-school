import { KEEP_TERM_TEXTS, KeepTermScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';

/**
 * Экран «Оставить» в беседе: дело ждёт — вопрос срока и подсказка своего
 * срока, формат кодом (`5d`, `2w`), как на экране срока потока; неверный
 * срок — замечание пакета над этим же видом. «Через неделю» и «Через две
 * недели» — одним рядом, «🔕 Не напоминать» — вторым; «✍️ Свой срок» кнопкой
 * не показываем — подсказка выше зовёт писать сразу (сообщение — основное
 * действие). Решать не нужно — строка состояния, кнопок решения нет: только
 * «Назад» беседы.
 */
export const KeepTermView = ScreenPresenter.of(KeepTermScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(KeepTermScreenDef.label);
    if (data.state !== 'open') {
      return kit.message(KEEP_TERM_TEXTS[data.state], kit.options);
    }
    const text = new TextBuilder()
      .text(KEEP_TERM_TEXTS.question)
      .line()
      .text('Свой срок — напиши сообщением: ')
      .code('5d')
      .text(' — пять дней, ')
      .code('2w')
      .text(' — две недели.');
    const shown = kit.options.filter(
      (option) => !(option.kind === 'action' && option.name === 'write'),
    );
    return kit.message(
      text.build(),
      ViewRows.of(shown).join('term', ['week', 'twoWeeks']).options,
    );
  },
});
