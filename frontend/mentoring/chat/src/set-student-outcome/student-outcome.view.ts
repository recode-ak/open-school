import { StudentOutcomeScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/** Заголовок экрана, когда итог уже поставлен: его можно сменить. */
const CHANGE_TITLE = '🎯 Сменить итог';

/** Слова о положении записи, когда итог ставить рано или он не нужен. */
const STATE_NOTES = {
  enrolled:
    'Студент ещё не начал учиться: итог ставится, когда пройдена программа.',
  /** Ушёл, как ушёл: сам, перестал учиться или прежняя запись без признака. */
  left: {
    self: 'Студент покинул учёбу: итог не нужен.',
    stopped: 'Студент перестал учиться: итог не нужен.',
    unknown: 'Учёба в потоке закончилась: итог не нужен.',
  },
} as const;

/** Слова об итоге в строке «Сейчас:» — подписи действий экрана. */
const CURRENT_LABELS = {
  advanced: StudentOutcomeScreenDef.actions.advanced.label,
  not_advanced: StudentOutcomeScreenDef.actions.notAdvanced.label,
  unfinished: StudentOutcomeScreenDef.actions.unfinished.label,
} as const;

/**
 * «Итог» в беседе: заголовок «Итог» или «Сменить итог», поток и студент, при
 * смене — строка «Сейчас:» теми же словами, что кнопки. Без права управлять
 * потоком — слова о том, что итог ставит ментор; зачисленному — когда итог
 * ставится; ушедшему — как ушёл и что итог не нужен. Кнопки и подтверждения
 * — варианты по умолчанию из Def.
 */
export const StudentOutcomeView = ScreenPresenter.of(StudentOutcomeScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(StudentOutcomeScreenDef.label);
    const title =
      data.current === undefined ? StudentOutcomeScreenDef.label : CHANGE_TITLE;
    const text = new TextBuilder()
      .bold(title)
      .paragraph()
      .bold('Студент:')
      .text(` ${data.studentName ?? 'Студент'}`)
      .line()
      .bold('Поток:')
      .text(` «${data.streamTitle}»`);
    if (data.current !== undefined) {
      text.line().bold('Сейчас:').text(` ${CURRENT_LABELS[data.current]}`);
    }
    if (!data.canManage) {
      text.paragraph().text('Итог ставит ментор потока.');
    } else if (data.state === 'enrolled') {
      text.paragraph().text(STATE_NOTES.enrolled);
    } else if (data.state === 'left') {
      text.paragraph().text(STATE_NOTES.left[data.left ?? 'unknown']);
    }
    return kit.message(text.build(), kit.options);
  },
});
