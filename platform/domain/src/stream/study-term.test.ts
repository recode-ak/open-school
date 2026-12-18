import { describe, expect, test } from 'bun:test';
import * as v from 'valibot';
import {
  KEEP_TERM,
  KeepTermVo,
  PAUSE_TERM,
  PauseTermVo,
  STREAM_IDLE_TERM,
  StreamIdleTermVo,
  StudyTerm,
} from './study-term';

// Д-1: разбор срока `Nd`/`Nw` с границами — один на «Напомнить позже» (1–56 дней)
// и срок потока Ф5 (10–90 дней): границы — параметр.
describe('StudyTerm.days — срок «Напомнить позже» (1d–8w)', () => {
  test.each([
    ['5d', 5],
    ['2w', 14],
    ['1d', 1],
    ['8w', 56],
    [' 5d ', 5],
    ['5D', 5],
    ['05d', 5],
  ])('%p → %p', (text, days) => {
    expect(StudyTerm.days(text, KEEP_TERM)).toBe(days);
  });

  test.each(['0d', '9w', '57d', '5', 'd5', '1.5w', '5 d', '', '1000d', '-5d'])(
    '%p — не срок',
    (text) => {
      expect(StudyTerm.days(text, KEEP_TERM)).toBeUndefined();
    },
  );
});

describe('StudyTerm.days — границы параметром (срок потока 10–90)', () => {
  test.each(['10d', '90d'])('%p — да', (text) => {
    expect(StudyTerm.days(text, STREAM_IDLE_TERM)).toBeDefined();
  });

  test.each(['9d', '91d', '13w'])('%p — нет', (text) => {
    expect(StudyTerm.days(text, STREAM_IDLE_TERM)).toBeUndefined();
  });
});

// Д-1 (Ф5): срок без занятий потока во входе — та же схема у UC и экрана.
describe('StreamIdleTermVo — схема входа срока потока', () => {
  test.each(['30d', '4w', '10d', '90d'])('%p — принят', (text) => {
    expect(v.safeParse(StreamIdleTermVo, text).success).toBe(true);
  });

  test.each(['9d', '91d', '13w', ''])('%p — отказ', (text) => {
    expect(v.safeParse(StreamIdleTermVo, text).success).toBe(false);
  });
});

describe('KeepTermVo — схема входа «Напомнить позже»', () => {
  test('срок в границах — принят, вне — отказ', () => {
    expect(v.safeParse(KeepTermVo, '2w').success).toBe(true);
    expect(v.safeParse(KeepTermVo, '9w').success).toBe(false);
  });
});

// Пауза в учёбе: срок 1–90 дней; остаток за поток — правило записи, не схемы.
describe('PauseTermVo — схема входа срока паузы', () => {
  test.each([
    ['1d', 1],
    [' 2W ', 14],
    ['90d', 90],
    ['12w', 84],
  ])('%p — принят, %p дн.', (text, days) => {
    expect(v.safeParse(PauseTermVo, text).success).toBe(true);
    expect(StudyTerm.days(text, PAUSE_TERM)).toBe(days);
  });

  test.each([
    '0d',
    '91d',
    '13w',
    '999w',
    'abc',
    '-5d',
    '1e3d',
    '5d; x',
    '\uFF15d',
    '',
  ])('%p — отказ', (text) => {
    expect(v.safeParse(PauseTermVo, text).success).toBe(false);
  });

  test('текст отказа не повторяет введённое', () => {
    const parsed = v.safeParse(PauseTermVo, '5d; drop');
    expect(parsed.issues?.[0]?.message).not.toContain('drop');
  });
});
