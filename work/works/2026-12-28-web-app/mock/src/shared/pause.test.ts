import { expect, test } from 'bun:test';
import { mockData } from '../../data/mock.ts';
import type { StudentRecord, StudyPause } from '../../data/mock.types.ts';
import { lastPauseDay, pauseDays, pauseOffer, takePause } from './pause.ts';

const zone = 'Asia/Almaty';
const now = Date.parse(mockData.now);

const recordOf = (id: string): StudentRecord => {
  const found = mockData.records.find((record) => record.id === id);
  if (!found) throw new Error(id);
  return found;
};
const marina = recordOf('marina-core');
const timur = recordOf('timur-core');
const pause = (part: Partial<StudyPause>): StudyPause => ({
  takenAt: '2026-11-02T09:30:00+05:00',
  lastDay: '2026-11-08',
  ended: null,
  ...part,
});

test('дни паузы: последний день входит, кончилась занятием — по факту', () => {
  expect(pauseDays(pause({}), zone)).toBe(7);
  expect(
    pauseDays(pause({ ended: { at: '2026-11-09T00:00:00+05:00', by: 'term' } }), zone),
  ).toBe(7);
  expect(
    pauseDays(pause({ ended: { at: '2026-11-06T21:35:00+05:00', by: 'study' } }), zone),
  ).toBe(4);
  expect(
    pauseDays(pause({ ended: { at: '2026-11-02T21:35:00+05:00', by: 'study' } }), zone),
  ).toBe(1);
});

test('Марина: пауза идёт — продлить встык, остаток 23 из 30', () => {
  const offer = pauseOffer(marina, 30, now, zone);
  expect(offer).toMatchObject({ kind: 'extend', used: 7, left: 23, total: 30 });
  if (offer.kind === 'none') throw new Error(offer.reason);
  expect(lastPauseDay(offer, 7)).toBe('2026-12-28');
  expect(lastPauseDay(offer, 23)).toBe('2027-01-13');
});

test('Тимур: паузы нет — новая считается с сегодняшнего дня', () => {
  const offer = pauseOffer(timur, 30, now, zone);
  expect(offer).toMatchObject({ kind: 'new', used: 0, left: 30 });
  if (offer.kind === 'none') throw new Error(offer.reason);
  expect(lastPauseDay(offer, 1)).toBe('2026-12-16');
  expect(lastPauseDay(offer, 7)).toBe('2026-12-22');
});

test('паузу взять нельзя: занятие идёт, программа пройдена, дней нет', () => {
  const none = (record: StudentRecord, total = 30) => {
    const offer = pauseOffer(record, total, now, zone);
    return offer.kind === 'none' ? offer.reason : offer.kind;
  };
  expect(none(recordOf('ilyas-core'))).toBe('in-session');
  expect(none(recordOf('sanzhar-core'))).toBe('finished');
  expect(none(marina, 7)).toBe('no-days');
});

test('взятая пауза меняет запись: продление — ту же, новая — ещё одну', () => {
  const extended = takePause(marina, 7, 30, now, zone);
  expect(extended.pauses).toHaveLength(1);
  expect(extended.pauses[0]).toMatchObject({ lastDay: '2026-12-28', ended: null });

  const taken = takePause(recordOf('erlan-core'), 14, 30, now, zone);
  expect(taken.pauses.at(-1)).toMatchObject({ lastDay: '2026-12-29', ended: null });
  expect(taken).toMatchObject({ standing: 'paused', idle: null });
});

test('дней больше остатка или меньше одного — ошибка', () => {
  expect(() => takePause(marina, 24, 30, now, zone)).toThrow();
  expect(() => takePause(marina, 0, 30, now, zone)).toThrow();
});
