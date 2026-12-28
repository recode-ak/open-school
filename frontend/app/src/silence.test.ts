import { expect, test } from 'bun:test';
import { CoreErrors } from 'dmg-core';
import { Silence } from './silence';

test('Silence.is: сервис не ответил — да, другой отказ — нет', () => {
  const { SERVICE_UNAVAILABLE, SERVER_INTERNAL } = CoreErrors;

  expect(Silence.is(SERVICE_UNAVAILABLE.make({ service: 'polis' }))).toBe(true);
  expect(Silence.is(SERVER_INTERNAL.make())).toBe(false);
});
