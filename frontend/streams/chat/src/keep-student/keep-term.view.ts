import { TermHint } from '@o-scl/fe-learning-chat/public';
import { LocalZone } from '@o-scl/kernel';
import {
  IDLE_PAUSE_TEXTS,
  KEEP_TERM_TEXTS,
  KeepTermScreenDef,
} from '@o-scl/ui';
import { type DataOf, DefText } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';

type Data = DataOf<typeof KeepTermScreenDef>;

/**
 * Экран «⏰ Напомнить позже» в беседе (SC-16, шаг 2): задача ждёт — вопрос
 * срока жирным; что напоминание только для ментора и дата записи «перестал
 * учиться», которую оно не сдвигает (после предупреждения — и его день);
 * совет предложить паузу с остатком или «паузы не осталось»; дни готовых
 * сроков; подсказка своего срока, формат кодом (`5d`, `2w`), как на экране
 * срока потока. Неверный срок — замечание пакета отдельным сообщением. «Через
 * неделю» и «Через две недели» — одним рядом, «🔕 Не напоминать» — вторым;
 * «✍️ Свой срок» кнопкой не показываем — подсказка выше зовёт писать сразу
 * (сообщение — основное действие). Решать не нужно — строка состояния (на
 * паузе — по какой день), кнопок решения нет: только «Назад» беседы.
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
    const text = new TextBuilder().bold(KEEP_TERM_TEXTS.question).paragraph();
    for (const line of KeepFacts.lines(data)) text.text(line).line();
    const shown = kit.options.filter(
      (option) => !(option.kind === 'action' && option.name === 'write'),
    );
    return kit.message(
      TermHint.write(text).text('.').build(),
      ViewRows.of(shown).join('term', ['week', 'twoWeeks']).options,
    );
  },
});

/** Сведения над сроками: дата записи, совет о паузе, дни готовых сроков. */
class KeepFacts {
  private constructor() {}

  /** Строки по порядку SC-16; чего нет в данных — строки нет. */
  static lines(data: Data): readonly string[] {
    const day = (value: string | undefined) =>
      value === undefined ? '' : LocalZone.shortDay(value);
    const record = day(data.recordDay);
    return [
      data.warnedDay === undefined
        ? DefText.fill(KEEP_TERM_TEXTS.onlyYou, { record })
        : DefText.fill(KEEP_TERM_TEXTS.onlyYouWarned, {
            warned: day(data.warnedDay),
            record,
          }),
      ...KeepFacts.pause(data.pause),
      DefText.fill(KEEP_TERM_TEXTS.ends, {
        week: day(data.remindWeek),
        twoWeeks: LocalZone.sentenceEnd(day(data.remindTwoWeeks)),
      }),
    ];
  }

  /** Совет о паузе: осталась — с остатком; не осталось — со сроком потока. */
  private static pause(pause: Data['pause']): readonly string[] {
    if (pause === undefined) return [];
    if (pause.leftDays > 0) {
      return [
        DefText.fill(KEEP_TERM_TEXTS.pauseAdvice, {
          leftDays: pause.leftDays,
        }),
      ];
    }
    return [
      `${DefText.fill(IDLE_PAUSE_TEXTS.noneLeft, { termDays: pause.termDays })}${KEEP_TERM_TEXTS.noneLeftTail}`,
    ];
  }
}

/** Строка состояния, когда решать уже не нужно. */
class KeepStateLine {
  private constructor() {}

  /** На паузе — с её последним днём; прочее — строка состояния как есть. */
  static of(
    state: Exclude<Data['state'], 'open'>,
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
