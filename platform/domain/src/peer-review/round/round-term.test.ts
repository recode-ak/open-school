import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { ExpiryHours } from '../review-campaign';
import { RoundTerm } from './round-term';

// Срок круга: три дня, конец — днём по часам школы.

const term = new RoundTerm(new ExpiryHours(LocalZone.of('Asia/Almaty')));
const at = (local: string) => Date.parse(`${local}+05:00`);

describe('RoundTerm', () => {
  it.each([
    ['днём — ровно три дня', '2026-12-29T14:07', '2027-01-01T14:07'],
    ['вечером — утро после', '2026-12-29T22:30', '2027-01-02T09:00'],
    ['ночью — утро того же дня', '2026-12-29T03:00', '2027-01-01T09:00'],
  ])('открыт %s', (_, openedAt, endsAt) => {
    expect(term.endsAt(at(openedAt))).toBe(at(endsAt));
  });

  it.each([
    ['раньше чем за сутки', '2026-12-30T13:59', false],
    ['ровно за сутки', '2026-12-30T14:00', true],
    ['ночью', '2026-12-31T08:59', false],
    ['за минуту до конца', '2026-12-31T13:59', true],
    ['срок вышел', '2026-12-31T14:00', false],
  ])('последний день при конце в 14:00, %s: %p', (_, now, isLast) => {
    expect(term.isLastDay(at('2026-12-31T14:00'), at(now))).toBe(isLast);
  });
});
