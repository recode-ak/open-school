import { describe, expect, test } from 'bun:test';
import { FateEnding } from './fate-ending';

// Окончание учёбы в карточках дел отзывов — одно место: снимок окна (итог
// модуля у окна «завершил», кто закончил у окна «ушёл») → хвост строки
// ментора после «закончилась» и первая строка студента. У окон до снимка
// полей нет — без хвоста.

const TITLE = 'JS Core — Поток 2';

describe('окончание учёбы по снимку окна', () => {
  test.each([
    {
      when: 'модуль пройден',
      fate: { moduleOutcome: 'advanced' as const },
      mentor: ': модуль пройден',
      student: `✍️ Учёба в потоке «${TITLE}» закончилась: модуль пройден`,
    },
    {
      when: 'модуль пройден, но не освоен',
      fate: { moduleOutcome: 'not_advanced' as const },
      mentor: ': модуль пройден, но не освоен',
      student: `✍️ Учёба в потоке «${TITLE}» закончилась: модуль пройден, но не освоен`,
    },
    {
      when: 'модуль не пройден',
      fate: { moduleOutcome: 'unfinished' as const },
      mentor: ': модуль не пройден',
      student: `✍️ Учёба в потоке «${TITLE}» закончилась: модуль не пройден`,
    },
    {
      when: 'покинул учёбу сам',
      fate: { leftBy: 'self' as const },
      mentor: ': студент покинул учёбу',
      student: `✍️ Ты покинул учёбу в потоке «${TITLE}»`,
    },
    {
      when: 'перестал учиться',
      fate: { leftBy: 'stopped' as const },
      mentor: ': студент перестал учиться',
      student: `✍️ Ты перестал учиться в потоке «${TITLE}»`,
    },
    {
      when: 'снимка нет (окно до выпуска)',
      fate: {},
      mentor: '',
      student: `✍️ Учёба в потоке «${TITLE}» закончилась`,
    },
  ])('$when — хвост ментора и строка студента', ({ fate, mentor, student }) => {
    const ending = FateEnding.of(fate);

    expect(ending.mentorTail()).toBe(mentor);
    expect(ending.studentLine(TITLE)).toBe(student);
  });
});
