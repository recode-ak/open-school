import { NOT_NOW_TEXTS, QuestionnaireScreenDef } from '@o-scl/ui';
import { ScreenPresenter, ViewRows } from 'dmg-ui/chat-ui';
import { QuestionnaireText } from '../shared/questionnaire-text';

/**
 * «Анкета» в беседе: текст по состоянию; варианты вопроса — выбор из списка
 * номерами (D-UI-159 `dmg-ui`): список — в тексте после вопроса, цифры —
 * кнопками, набранная цифра — ответ. «Пред.», «След.» и «Пропустить» — ряд
 * `nav`. «Ответить» не показываем: текст набирают сразу. Автокнопки «Назад»
 * в идущей анкете нет — её место у «⏹ Прервать анкету» (пометка `back` в
 * Def), `/back` нажимает её с вопросом. Следа в истории нет: нажатия правят
 * сообщение на месте.
 */
export const QuestionnaireView = ScreenPresenter.of(QuestionnaireScreenDef, {
  choices: { pick: 'numbers', mark: 'numbers' },
  caught: NOT_NOW_TEXTS,
  render: (view, kit) => {
    if (view.data === undefined)
      return kit.message(QuestionnaireScreenDef.label);
    const list = [kit.choices('pick'), kit.choices('mark')]
      .filter((block) => block !== '')
      .join('\n');
    const shown = kit.options.filter(
      (option) => !(option.kind === 'action' && option.name === 'write'),
    );
    return kit.message(
      QuestionnaireText.of(
        view.data,
        kit.capabilities.textWithOptions.unit,
        list,
      ),
      ViewRows.of(shown).join('nav', ['prev', 'next', 'keep', 'skip']).options,
    );
  },
});
