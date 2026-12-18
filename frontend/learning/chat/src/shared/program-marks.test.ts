import { describe, expect, test } from 'bun:test';
import { ProgramMarks } from './program-marks';

// Значки статуса строки программы: «✅», «▶️», «🔒»; у «в процессе» не учащейся
// записи (признак `stopped` из данных экрана) — «📍», как «📍 Следующий шаг»:
// «⏸» — только пауза (SC-14). Вид сам признак не
// выводит: он приходит в строке.

describe('значки программы', () => {
  test.each([
    ['completed', '✅'],
    ['current', '▶️'],
    ['locked', '🔒'],
  ] as const)('%s — «%s»', (status, mark) => {
    expect(ProgramMarks.mark(status)).toBe(mark);
  });

  test('«в процессе» с stopped — «📍»', () => {
    expect(ProgramMarks.mark('current', true)).toBe('📍');
  });

  test('stopped у пройденного и закрытого узла значок не меняет', () => {
    expect(ProgramMarks.mark('completed', true)).toBe('✅');
    expect(ProgramMarks.mark('locked', true)).toBe('🔒');
  });
});

describe('строка программы', () => {
  const TITLE = 'Контракт модуля';

  test('живая запись: «2. ▶️ Контракт модуля»', () => {
    expect(ProgramMarks.row(2, { title: TITLE, status: 'current' })).toBe(
      `2. ${ProgramMarks.mark('current')} ${TITLE}`,
    );
  });

  test('запись не учится, шаг «в процессе» с stopped: «2. 📍 Контракт модуля»', () => {
    expect(
      ProgramMarks.row(2, { title: TITLE, status: 'current', stopped: true }),
    ).toBe(`2. ${ProgramMarks.mark('current', true)} ${TITLE}`);
  });

  test('строка без статуса (ментор, гость): значка нет, дополнение — как раньше', () => {
    expect(ProgramMarks.row(1, { title: 'Основы', meta: '(2 урока)' })).toBe(
      '1. Основы (2 урока)',
    );
  });
});
