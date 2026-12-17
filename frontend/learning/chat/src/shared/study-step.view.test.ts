import { describe, expect, test } from 'bun:test';
import { StudyStepView } from './study-step.view';

// Шаг занятия в беседе: текст карточки — общий с шагом программы
// (`StepCardText`) и закреплён снимками примеров беседы (`studyStep`:
// корень крошек «🎓 Занятие», строка «Занятие не начато», строка о занятии,
// закрытом в другом потоке); тексты отказов «Выполнено» — тоже в снимках
// беседы. Здесь — след в истории.

describe('шаг занятия — след в истории (D-UI-52)', () => {
  test('ключ следа — адрес шага: следующий шаг приходит новым сообщением, прошлый остаётся', () => {
    const address = {
      streamId: 's',
      projectId: 'p',
      lessonId: 'l',
      stepId: 'a',
    };
    const next = { ...address, stepId: 'b' };
    const keyOf = (addr: unknown) =>
      StudyStepView.history({ address: addr } as never);

    expect(keyOf(address)).toBeDefined();
    expect(keyOf(address)).not.toBe(keyOf(next));
  });
});
