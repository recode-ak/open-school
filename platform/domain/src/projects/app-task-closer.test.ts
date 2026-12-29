import { beforeEach, describe, expect, it } from 'bun:test';
import { CoreErrors, type DomainError, ok, type Result } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import { AppTaskCloser } from './app-task-closer';
import type { AppTaskClosing } from './app-task-list.types';

const task = (key: string): AppTaskClosing => ({
  kind: 'questionnaire.complete',
  key,
  outcome: 'done',
});

let answers: Record<string, Result<unknown, DomainError>>;
let asked: string[];
let noted: unknown[];

beforeEach(() => {
  answers = {};
  asked = [];
  noted = [];
});

const close = (...keys: string[]) =>
  new AppTaskCloser({
    close: async ({ key }) => {
      asked.push(key);
      return answers[key] ?? ok({ closed: true });
    },
    logger: { error: (...line) => noted.push(line) },
    name: 'answer',
  }).close(keys.map(task));

describe('AppTaskCloser', () => {
  it('закрывает все по порядку; нечего — polis не спрошен', async () => {
    expectOk(await close());
    expect(asked).toEqual([]);

    expectOk(await close('а', 'б'));

    expect(asked).toEqual(['а', 'б']);
    expect(noted).toEqual([]);
  });

  it('polis молчит — отказ, дальше не спрашивает', async () => {
    answers.а = CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'polis' });

    expectErr(await close('а', 'б'), 'SERVICE_UNAVAILABLE');

    expect(asked).toEqual(['а']);
    expect(noted).toEqual([]);
  });

  it('прочий отказ человеку не мешает: строка в журнале, остальное закрыто', async () => {
    answers.а = CoreErrors.SERVER_INTERNAL.err();

    expectOk(await close('а', 'б'));

    expect(asked).toEqual(['а', 'б']);
    expect(noted).toEqual([
      [
        'answer',
        'polis не закрыл дело — лишнее снимет сверка',
        { ...task('а'), code: 'SERVER_INTERNAL' },
      ],
    ]);
  });
});
