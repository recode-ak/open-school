import { LocalZone } from '@o-scl/kernel';
import { PAUSE_TERM_TEXTS, PauseTermScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { PauseLines } from '../shared/pause-lines';
import { TermHint } from '../shared/term-hint';

type Data = DataOf<typeof PauseTermScreenDef>;
type Term = Data['terms'][number];

/** Строка «пауза не нужна» по причине; `no_left` — свой абзац с выходами. */
const NONE_LINES: Readonly<
  Record<Exclude<NonNullable<Data['reason']>, 'no_left'>, string>
> = {
  session: PAUSE_TERM_TEXTS.session,
  awaits_outcome: PAUSE_TERM_TEXTS.awaitsOutcome,
  not_started: PAUSE_TERM_TEXTS.notStarted,
  not_studying: PAUSE_TERM_TEXTS.notStudying,
};

/** Слова сроков в строке «📅»: первое — с заглавной. */
const TERM_WORDS: Readonly<
  Record<'new' | 'extend', Readonly<Record<Term['kind'], string>>>
> = {
  new: { week: 'неделя', twoWeeks: 'две недели', left: 'остаток' },
  extend: { week: 'ещё неделя', twoWeeks: 'ещё две недели', left: 'остаток' },
};

/**
 * Экран срока паузы в беседе. Взять — заголовок жирным с потоком, что даёт
 * пауза, остаток, дни готовых сроков строкой «📅», свой срок с форматом и
 * границами кодом (как у срока потока); продлить — заголовок, нынешний
 * последний день, остаток, дни, свой срок. Сроки — одним рядом, «✍️ Свой
 * срок» кнопкой не показываем: строка зовёт писать сразу (основное действие).
 * Взять нельзя — строка причины и «🎓 Моя учёба»; паузы не осталось — остаток,
 * что можно сделать, «▶️ К учёбе» и «🚪 Покинуть учёбу».
 */
export const PauseTermView = ScreenPresenter.of(PauseTermScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(PauseTermScreenDef.label);
    if (data.view === 'none') {
      const text =
        data.reason === 'no_left' || data.reason === undefined
          ? new TextBuilder()
              .text(PauseLines.left(0, data.term))
              .line()
              .text(PAUSE_TERM_TEXTS.noneLeftNext)
          : new TextBuilder().text(NONE_LINES[data.reason]);
      return kit.message(text.build(), kit.options);
    }
    const extend = data.view === 'extend';
    const text = new TextBuilder().bold(PauseLines.title(extend, data.title));
    if (extend && data.lastDay !== undefined) {
      text.line().text(PauseLines.now(data.lastDay));
    } else {
      text
        .paragraph()
        .text(PAUSE_TERM_TEXTS.gives)
        .line()
        .text(PAUSE_TERM_TEXTS.dayAfter);
    }
    text.paragraph().text(PauseLines.left(data.left, data.term));
    const days = PauseTermLines.days(data.terms, extend);
    if (days !== undefined) text.line().text(days);
    TermHint.write(text.line())
      .text('; можно от ')
      .code('1d')
      .text(' до ')
      .code(`${data.left}d`)
      .text('.');
    const shown = kit.options.filter(
      (option) => !(option.kind === 'action' && option.name === 'write'),
    );
    return kit.message(
      text.build(),
      ViewRows.of(shown).join('terms', ['term']).options,
    );
  },
});

/** Строка «📅» экрана срока: последний день каждого готового срока. */
class PauseTermLines {
  private constructor() {}

  /** «📅 Неделя — по 23 дек., две недели — по 30 дек.»; сроков нет — `undefined`. */
  static days(terms: readonly Term[], extend: boolean): string | undefined {
    if (terms.length === 0) return undefined;
    const words = TERM_WORDS[extend ? 'extend' : 'new'];
    const parts = terms.map(
      (term) => `${words[term.kind]} — по ${LocalZone.shortDay(term.lastDay)}`,
    );
    const line = parts.join(', ');
    return `📅 ${line.charAt(0).toUpperCase()}${line.slice(1)}`;
  }
}
