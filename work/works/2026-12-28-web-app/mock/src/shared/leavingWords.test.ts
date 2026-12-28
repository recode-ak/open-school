import { expect, test } from 'bun:test';
import { farewell, leftTitle, pauseInstead, returnTerms, wayBack } from './leavingWords.ts';

test('кто как ушёл — разными словами', () => {
  expect(leftTitle('voluntary')).toBe('Ты покинул учёбу');
  expect(leftTitle('inactivity')).toBe('Ты перестал учиться');
});

test('прощание: в день ухода — об уведомлении, в наборе — ни слова о прогрессе', () => {
  expect(farewell({ kind: 'can-ask' }, true)).toBe(
    'Прогресс сохранён, ментору придёт уведомление.',
  );
  expect(farewell({ kind: 'can-ask' }, false)).toBe('Прогресс сохранён.');
  expect(farewell({ kind: 'enroll-again' }, true)).toBe('Ментору придёт уведомление.');
  expect(farewell({ kind: 'enroll-again' }, false)).toBe('');
});

test('как вернуться: просьба, запись заново или новый поток', () => {
  expect(wayBack({ kind: 'can-ask' })).toMatch(/попросись обратно, решит ментор/);
  expect(wayBack({ kind: 'enroll-again' })).toMatch(/запишись снова, пока идёт набор/);
  expect(wayBack({ kind: 'closed' })).toMatch(/^Поток завершён/);
  expect(returnTerms).toMatch(/с того же шага, прогресс сохранён\.$/);
});

test('пауза рядом с уходом: сколько дней есть или почему её не взять', () => {
  const days = { used: 0, total: 30, left: 30 };
  expect(pauseInstead({ ...days, kind: 'new', after: '2026-12-15' })).toEqual({
    action: 'Взять паузу',
    note: 'Есть 30\u00a0дней. Пока идёт пауза, не напишем, что учёба стоит.',
  });
  expect(
    pauseInstead({ used: 7, total: 30, left: 23, kind: 'extend', after: '2026-12-21' }),
  ).toEqual({
    action: 'Продлить паузу',
    note: 'Сейчас она по 21 декабря. Есть ещё 23\u00a0дня.',
  });
  expect(pauseInstead({ ...days, kind: 'none', reason: 'in-session' })).toEqual({
    action: null,
    note: 'Паузу можно взять, когда завершишь занятие.',
  });
});
