import { describe, expect, test } from 'bun:test';
import { ErrorText } from './error-text';

const TOKEN = '123456789:FAKE-token_FAKE-token_FAKE-token_00';
const network = () =>
  Object.assign(new TypeError('обрыв'), {
    code: 'ECONNRESET',
    path: `https://api.telegram.org/bot${TOKEN}/sendMessage`,
  });

describe('ErrorText — ошибка целиком для лога', () => {
  test('вид, текст, код и причина — есть, токена нет', () => {
    const text = ErrorText.of(new Error('запрос', { cause: network() }));

    expect(text).toStartWith('Error\n');
    for (const part of ['запрос', 'обрыв', 'ECONNRESET', '/bot***/']) {
      expect(text).toContain(part);
    }
    expect(text).not.toContain(TOKEN);
  });

  test('AggregateError — свой текст и вложенные', () => {
    const text = ErrorText.of(new AggregateError([network()], 'обе попытки'));

    expect(text).toStartWith('AggregateError: обе попытки\n');
    expect(text).toContain('ECONNRESET');
    expect(text).not.toContain(TOKEN);
  });

  test.each([
    ['строка', 'string\n"строка"'],
    [undefined, 'undefined\nundefined'],
    [null, 'null\nnull'],
  ])('не ошибка, %p — тип значения', (value, text) => {
    expect(ErrorText.of(value)).toBe(text);
  });

  test('печать и поля ошибки бросают — слова вместо подробностей', () => {
    const hostile = new Error('сбой');
    const refuse = () => {
      throw new Error('не читается');
    };
    Object.defineProperty(hostile, 'name', { get: refuse });
    Object.defineProperty(hostile, Bun.inspect.custom, { value: refuse });

    expect(ErrorText.of(hostile)).toBe('ошибка\nподробности не печатаются');
  });
});
