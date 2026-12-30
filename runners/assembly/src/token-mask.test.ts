import { describe, expect, test } from 'bun:test';
import { TokenMask } from './token-mask';

const TOKEN = '123456789:FAKE-token_FAKE-token_FAKE-token_00';

describe('TokenMask — токен бота в тексте лога', () => {
  test('адрес Bot API — метод виден, токена нет', () => {
    expect(
      TokenMask.hide(`https://api.telegram.org/bot${TOKEN}/sendMessage`),
    ).toBe('https://api.telegram.org/bot***/sendMessage');
  });

  test('токен сам по себе и несколько раз', () => {
    expect(TokenMask.hide(`token: "${TOKEN}", ${TOKEN}`)).toBe(
      'token: "***", ***',
    );
  });

  test.each(['\n', '\r', '\t', '\f', '\u0001', ' ', 'token='])(
    'токен после %j — и в тексте, и в JSON',
    (before) => {
      const text = `сбой${before}${TOKEN}`;

      expect(TokenMask.hide(text)).toBe(`сбой${before}***`);
      expect(TokenMask.hide(JSON.stringify({ text }))).not.toContain(TOKEN);
    },
  );

  test.each([
    '2026-12-30T16:01:00.000Z',
    '550e8400-e29b-41d4-a716-446655440001:550e8400-e29b-41d4-a716-446655440002',
    '{"chat":123456789,"text":"привет"}',
  ])('%s — прежний', (text) => {
    expect(TokenMask.hide(text)).toBe(text);
  });
});
