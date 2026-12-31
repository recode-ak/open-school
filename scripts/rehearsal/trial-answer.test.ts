import { describe, expect, test } from 'bun:test';
import type { TrialQuestion } from './rehearsal.types';
import { TRIAL_WORDS, TrialAnswer } from './trial-answer';

const option = (code: string, clarify = false) => ({
  ...{ code, label: code },
  ...(clarify && { clarify }),
});
const choice = (code: string, over: Partial<TrialQuestion> = {}) =>
  ({
    ...{ code, text: code, kind: 'choice', required: true },
    options: [option('a'), option('b'), option('c', true)],
    ...over,
  }) as TrialQuestion;
const after = (question: string, ...options: string[]) => ({
  showIf: [{ question, options }],
});

describe('TrialAnswer', () => {
  test('один вариант: сначала тот, что откроет больше вопросов, потом с уточнением, потом первый', () => {
    const [fork, plain] = [choice('fork'), choice('plain')];
    const bare = choice('bare', { options: [option('a'), option('b')] });
    const all = [
      ...[fork, plain, bare],
      choice('x', after('fork', 'b')),
      choice('y', after('fork', 'a', 'b')),
    ];
    const answer = new TrialAnswer(all);
    expect(answer.to(fork)).toEqual({ options: ['b'] });
    expect(answer.to(plain)).toEqual({
      ...{ options: ['c'], clarify: { c: TRIAL_WORDS } },
    });
    expect(answer.to(bare)).toEqual({ options: ['a'] });
  });

  test('несколько — два последних, с уточнением; словами — слова', () => {
    const many = choice('many', { max: 3 });
    const answer = new TrialAnswer([many]);
    expect(answer.to(many)).toEqual({
      ...{ options: ['b', 'c'], clarify: { c: TRIAL_WORDS } },
    });
    const words = choice('words', { kind: 'words', options: undefined });
    expect(answer.to(words)).toEqual({ words: TRIAL_WORDS });
  });
});
