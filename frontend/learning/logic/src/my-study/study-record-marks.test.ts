import { describe, expect, test } from 'bun:test';
import type { StudentStatus } from '@o-scl/domain/stream/contract';
import { StudyRecordMarks } from './study-record-marks';

// Подпись строки списка записей в хабе учёбы: «<значок> <название потока> ·
// <подпись статуса>» не длиннее 44 знаков, значок и подпись — свои у каждого из
// каждого статуса домена (подписи как у `StudentArDef`). Название режется по
// остаток строки, подпись статуса остаётся целой; названия потока нет —
// «Поток без названия». У ушедшего подпись — по инициатору, из признаков исхода
// записи: «Покинул учёбу», «Перестал учиться», признака нет — «Учёба
// закончилась».

const LIMIT = 44;

const MARKS: readonly [StudentStatus, string, string][] = [
  ['enrolled', '▶️', 'Зачислен'],
  ['active', '▶️', 'Учится'],
  ['advanced', '✅', 'Пройден'],
  ['not_advanced', '🟡', 'Пройден, но не освоен'],
  ['unfinished', '❌', 'Не пройден'],
  ['abandoned', '🚪', 'Учёба закончилась'],
  ['requested', '📨', 'Заявка'],
  ['declined', '🚫', 'Заявка отклонена'],
];

describe('подпись строки списка', () => {
  test.each(MARKS)(
    'статус %s: значок «%s», подпись «%s»',
    (status, mark, text) => {
      expect(StudyRecordMarks.label(status, 'Основы JavaScript')).toBe(
        `${mark} Основы JavaScript · ${text}`,
      );
    },
  );

  test('название точно по остатку: не режется', () => {
    // 2 (значок) + 1 + 17 + 3 (« · ») + 21 («Пройден, но не освоен») = 44.
    const title = 'a'.repeat(17);

    const label = StudyRecordMarks.label('not_advanced', title);

    expect(label).toBe(`🟡 ${title} · Пройден, но не освоен`);
    expect(label.length).toBe(LIMIT);
  });

  test('название на знак длиннее остатка: режется многоточием, подпись статуса цела, строка не длиннее 44', () => {
    const label = StudyRecordMarks.label('not_advanced', 'a'.repeat(18));

    expect(label.length).toBeLessThanOrEqual(LIMIT);
    expect(label.startsWith('🟡 ')).toBe(true);
    expect(label).toContain('...');
    expect(label.endsWith(' · Пройден, но не освоен')).toBe(true);
  });

  test('названия потока нет: «Поток без названия»', () => {
    expect(StudyRecordMarks.label('abandoned', undefined)).toBe(
      '🚪 Поток без названия · Учёба закончилась',
    );
  });
});

describe('подпись ушедшего — по инициатору', () => {
  test.each([
    [['left_voluntarily'], 'Покинул учёбу'],
    [['stopped_studying'], 'Перестал учиться'],
    [[], 'Учёба закончилась'],
  ] as const)('признаки %j — «… · %s»', (signs, text) => {
    expect(StudyRecordMarks.label('abandoned', 'Node.js — зима', signs)).toBe(
      `🚪 Node.js — зима · ${text}`,
    );
  });

  test('длинное название режется, подпись «Перестал учиться» цела, строка не длиннее 44', () => {
    const label = StudyRecordMarks.label('abandoned', 'a'.repeat(60), [
      'stopped_studying',
    ]);

    expect(label.length).toBeLessThanOrEqual(LIMIT);
    expect(label).toContain('...');
    expect(label.endsWith(' · Перестал учиться')).toBe(true);
  });

  test('у записи не в уходе признаки ухода подпись не меняют', () => {
    expect(
      StudyRecordMarks.label('active', 'Основы JavaScript', [
        'left_voluntarily',
      ]),
    ).toBe('▶️ Основы JavaScript · Учится');
  });
});
