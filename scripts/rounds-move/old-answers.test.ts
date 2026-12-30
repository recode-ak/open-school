import { describe, expect, it } from 'bun:test';
import { OldAnswers } from './old-answers';
import {
  answers,
  COURSE,
  day,
  oldQuestionnaire,
  questionsOf,
} from './rounds-move.test-kit';
import type { OldQuestionnaire } from './rounds-move.types';

// Разбор ответов прежней анкеты. Настоящий polis принимает разобранное в
// `../rounds-move.test.ts`; здесь — чего в годных записях не бывает.

type Told = Parameters<typeof answers>[1];
const read = (
  told: Told | OldQuestionnaire['answers'],
  questions = questionsOf(COURSE),
) =>
  new OldAnswers(
    oldQuestionnaire('анкета', 'желающий', {
      questionPool: { questions },
      answers: Array.isArray(told) ? told : answers(day(1), told as Told),
    }),
  );
const codes = (it: OldAnswers) => it.said.map(({ question }) => question);

describe('OldAnswers', () => {
  it('порядок — по вопросам, а не по записи: ответ ветки после открывшего', () => {
    const it = read({
      base_days: 'any',
      intensity: 'base',
      how_found: 'flyers',
    });

    expect(codes(it)).toEqual(['how_found', 'intensity', 'base_days']);
    expect(it.problems).toEqual([]);
  });

  it('ответ погасшей ветки снят и назван, а не потерян молча', () => {
    const it = read({ intensity: 'intensive', base_days: 'mon' });

    expect(codes(it)).toEqual(['intensity']);
    expect(it.hidden).toEqual(['base_days']);
    expect(it.missing).not.toContain('base_time');
    expect(it.missing).toContain('intensive_time');
  });

  it('уточнение — к варианту, который его просит; без слов — без него', () => {
    const [clarified] = read({ how_found: ['friends,other', 'Афиша'] }).said;
    const [bare] = read({ how_found: 'other' }).said;

    expect(clarified?.said).toEqual({
      options: ['friends', 'other'],
      clarify: { other: 'Афиша' },
    });
    expect(bare?.said).toEqual({ options: ['other'] });
  });

  it.each<[string, Told, string]>([
    ['варианта нет', { experience: 'guru' }, 'experience: такого варианта нет'],
    [
      'в одиночном выбрано два',
      { experience: 'beginner,advanced' },
      'experience: выбрано больше одного',
    ],
    [
      'слова при варианте, который их не просит',
      { experience: ['beginner', 'слова'] },
      'experience: уточнение не к чему отнести',
    ],
    ['текст без слов', { goal_text: 'text' }, 'goal_text: нет слов ответа'],
    ['чужой вопрос', { colour: 'red' }, 'colour: такого вопроса нет'],
  ])('%s — записи не верим', (_, told, why) => {
    expect(read(told).problems).toEqual([why]);
  });

  it('два ответа на один вопрос — записи не верим', () => {
    const twice = [
      ...answers(day(1), { experience: 'beginner' }),
      ...answers(day(2), { experience: 'advanced' }),
    ];

    expect(read(twice).problems).toEqual(['два ответа на один вопрос']);
  });
});
