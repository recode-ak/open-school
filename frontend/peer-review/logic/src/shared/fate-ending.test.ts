import { describe, expect, test } from 'bun:test';
import { FateEnding } from './fate-ending';

// Окончание учёбы в карточках задач отзывов — одно место: снимок окна (итог
// модуля у окна «завершил», кто закончил у окна «ушёл») → признак ветки
// первой строки обеих задач. У окон до снимка полей нет — признака нет. Строки
// веток — Def вкладов (снимок карточек бота, случаи `peer-review.*`).

describe('окончание учёбы по снимку окна', () => {
  test.each([
    {
      when: 'модуль пройден',
      fate: { moduleOutcome: 'advanced' as const },
      kind: 'advanced',
    },
    {
      when: 'модуль пройден, но не освоен',
      fate: { moduleOutcome: 'not_advanced' as const },
      kind: 'not_advanced',
    },
    {
      when: 'модуль не пройден',
      fate: { moduleOutcome: 'unfinished' as const },
      kind: 'unfinished',
    },
    {
      when: 'покинул учёбу сам',
      fate: { leftBy: 'self' as const },
      kind: 'self',
    },
    {
      when: 'перестал учиться',
      fate: { leftBy: 'stopped' as const },
      kind: 'stopped',
    },
    { when: 'снимка нет (окно до выпуска)', fate: {}, kind: undefined },
  ])('$when — признак $kind', ({ fate, kind }) => {
    expect(FateEnding.of(fate).kind()).toBe(kind);
  });
});
