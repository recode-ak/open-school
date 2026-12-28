import { describe, expect, test } from 'bun:test';
import type { CancelledAction } from '@o-scl/ui';
import { CancelledText } from './cancelled-text';

const textOf = (action: CancelledAction, reason = 'Набор закрыт') =>
  new CancelledText({ action, streamTitle: 'Fullstack JS', reason }).text();

describe('«Не получилось: …»', () => {
  test('действие с потоком, причина и «всё как было»', () => {
    expect(textOf('enroll')).toBe(
      [
        'Не получилось: запись в поток «Fullstack JS».',
        'Причина: набор закрыт.',
        'Всё осталось как было до нажатия.',
      ].join('\n'),
    );
  });

  test.each([
    ['create', 'создание потока «Fullstack JS»'],
    ['activate', 'запуск потока «Fullstack JS»'],
    ['complete', 'завершение потока «Fullstack JS»'],
    ['enroll', 'запись в поток «Fullstack JS»'],
    ['reenroll', 'запись в поток «Fullstack JS»'],
    ['approve', 'приём по заявке в поток «Fullstack JS»'],
    ['reinstate', 'возврат в поток «Fullstack JS»'],
    ['drop', 'выход из потока «Fullstack JS»'],
    ['advance', 'итог студента в потоке «Fullstack JS»'],
    ['notAdvance', 'итог студента в потоке «Fullstack JS»'],
    ['markUnfinished', 'итог студента в потоке «Fullstack JS»'],
  ] as const)('%s — «%s»', (action, words) => {
    expect(textOf(action).split('\n')[0]).toBe(`Не получилось: ${words}.`);
  });

  test.each([
    ['Сбой на нашей стороне', 'сбой на нашей стороне.'],
    ['Уже есть.', 'уже есть.'],
    ['Не вышло. Напиши ментору!', 'не вышло. Напиши ментору!'],
    ['U7 School закрыта', 'U7 School закрыта.'],
  ])('причина «%s» — «%s»', (reason, words) => {
    expect(textOf('enroll', reason).split('\n')[1]).toBe(`Причина: ${words}`);
  });
});
