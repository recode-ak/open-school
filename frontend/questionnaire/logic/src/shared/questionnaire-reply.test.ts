import { describe, expect, test } from 'bun:test';
import type { QuestionnaireQuestion } from '@o-scl/ui';
import { HEARD } from '../questionnaire-world.test-kit';
import { QuestionnaireReply } from './questionnaire-reply';

// Ответ на вопрос целиком: уточнение живёт, пока выбран его вариант.

const reply = (over: Partial<QuestionnaireQuestion> = {}) =>
  new QuestionnaireReply({
    ...{ code: 'heard', kind: 'multiple', text: 'Откуда узнал?' },
    ...{ options: HEARD, index: 1, total: 1 },
    ...over,
  });
const ANSWERED = {
  answer: { codes: ['friends', 'other'], clarify: { other: 'Подкаст' } },
};

describe('QuestionnaireReply', () => {
  test('вариант остался — уточнение к нему тоже; снят — уточнения нет', () => {
    expect(reply(ANSWERED).choice(['other', 'instagram'])).toEqual({
      ...{ options: ['other', 'instagram'], clarify: { other: 'Подкаст' } },
    });
    expect(reply(ANSWERED).choice(['friends'])).toEqual({
      options: ['friends'],
    });
  });

  test('уточнения ждут — слова уходят к своему варианту, выбор прежний', () => {
    expect(reply({ ...ANSWERED, clarifying: true }).words('Блог')).toEqual({
      ...{ options: ['friends', 'other'], clarify: { other: 'Блог' } },
    });
  });

  test('уточнения не ждут — слова и есть ответ', () => {
    expect(reply({ kind: 'text', options: [] }).words('Хочу в IT')).toEqual({
      words: 'Хочу в IT',
    });
  });
});
