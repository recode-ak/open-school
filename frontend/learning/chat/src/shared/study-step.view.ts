import { StudyStepScreenDef } from '@o-scl/ui';
import { ScreenPresenter, ViewRows } from 'dmg-ui/chat-ui';
import { StepCardText } from './step-card-text';

/**
 * Шаг занятия в беседе: тот же текст карточки, что у шага программы
 * (`StepCardText`), кнопки — занятия. Отказы «Выполнено» — своя причина
 * человеку, а не текст домена. След — адрес шага (D-UI-52): после
 * «Выполнено» следующий шаг приходит новым сообщением, пройденный остаётся
 * в беседе с отметкой нажатого — студент видит историю шагов.
 */
export const StudyStepView = ScreenPresenter.of(StudyStepScreenDef, {
  history: 'address',
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(StudyStepScreenDef.label);
    if (data.step === undefined) {
      return kit.message('⚠️ Шаг не найден или недоступен');
    }
    return kit.message(
      StepCardText.session(
        data.step,
        data.closedElsewhere?.streamTitle,
      ).build(),
      ViewRows.of(kit.options).join('session', ['complete', 'end']).options,
    );
  },
  caught: {
    STUDENT_STUDY_CLOSED:
      '🔒 Учёба в этом потоке уже закончена — шаг отметить нельзя. Программу можно читать.',
    STUDENT_STEP_NOT_CURRENT:
      'Отметить можно только текущий шаг — открой его и отметь там.',
  },
});
