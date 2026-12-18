import { TermHint } from '@o-scl/fe-learning-chat/public';
import { LocalZone } from '@o-scl/kernel';
import { KEEP_TERM_TEXTS, KeepTermScreenDef } from '@o-scl/ui';
import { type DataOf, DefText } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';

/**
 * Экран «Оставить» в беседе: дело ждёт — вопрос срока и подсказка своего
 * срока, формат кодом (`5d`, `2w`), как на экране срока потока; неверный
 * срок — замечание пакета над этим же видом. «Через неделю» и «Через две
 * недели» — одним рядом, «🔕 Не напоминать» — вторым; «✍️ Свой срок» кнопкой
 * не показываем — подсказка выше зовёт писать сразу (сообщение — основное
 * действие). Решать не нужно — строка состояния (на паузе — по какой день),
 * кнопок решения нет: только «Назад» беседы.
 */
export const KeepTermView = ScreenPresenter.of(KeepTermScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(KeepTermScreenDef.label);
    if (data.state !== 'open') {
      return kit.message(
        KeepStateLine.of(data.state, data.lastDay),
        kit.options,
      );
    }
    const text = TermHint.write(
      new TextBuilder().text(KEEP_TERM_TEXTS.question).line(),
    ).text('.');
    const shown = kit.options.filter(
      (option) => !(option.kind === 'action' && option.name === 'write'),
    );
    return kit.message(
      text.build(),
      ViewRows.of(shown).join('term', ['week', 'twoWeeks']).options,
    );
  },
});

/** Строка состояния, когда решать уже не нужно. */
class KeepStateLine {
  private constructor() {}

  /** На паузе — с её последним днём; прочее — строка состояния как есть. */
  static of(
    state: Exclude<DataOf<typeof KeepTermScreenDef>['state'], 'open'>,
    lastDay: string | undefined,
  ): string {
    if (state !== 'paused') return KEEP_TERM_TEXTS[state];
    return DefText.fill(KEEP_TERM_TEXTS.paused, {
      date:
        lastDay === undefined
          ? ''
          : LocalZone.sentenceEnd(LocalZone.shortDay(lastDay)),
    });
  }
}
