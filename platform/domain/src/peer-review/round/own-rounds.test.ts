import { describe, expect, it } from 'bun:test';
import { OwnRounds } from './own-rounds';

const MOVED = Date.UTC(2026, 11, 30, 9);
const round = (kind: string, openedAt = MOVED) => ({
  occasion: { kind },
  openedAt,
});

describe('OwnRounds — круги, о которых говорит и заботится школа', () => {
  it.each([
    ['study-ended', true],
    ['study-left', true],
    ['course-wish', false],
  ])('повод %s: %p', (kind, isOwn) => {
    expect(new OwnRounds(undefined).has(round(kind))).toBe(isOwn);
  });

  it('персональный — не отзывы, какой бы ни был повод: слова в нём не для всех', () => {
    const personal = { ...round('study-ended'), personal: true } as const;

    expect(OwnRounds.isReview(round('study-ended'))).toBeTrue();
    expect(OwnRounds.isReview(personal)).toBeFalse();
    expect(new OwnRounds(undefined).has(personal)).toBeFalse();
  });

  it('открыт раньше мига переноса — перенесённый: о нём не говорят; в самый миг — свой', () => {
    const rounds = new OwnRounds(MOVED);

    expect(rounds.has(round('study-ended', MOVED - 1))).toBeFalse();
    expect(rounds.has(round('study-ended'))).toBeTrue();
  });

  it('помечен перенесённым — не свой, хоть и открыт после мига переноса или миг неизвестен', () => {
    const moved = { ...round('study-left'), imported: true };

    for (const at of [MOVED, undefined]) {
      expect(new OwnRounds(at).has(moved)).toBeFalse();
      expect(new OwnRounds(at).isLeft(moved)).toBeFalse();
    }
  });

  it('закрытые ищут за неделю, но не раньше переноса', () => {
    const week = 7 * 24 * 60 * 60 * 1000;

    expect(new OwnRounds(undefined).closedSince(MOVED)).toBe(MOVED - week);
    expect(new OwnRounds(MOVED).closedSince(MOVED + 1)).toBe(MOVED);
    expect(new OwnRounds(MOVED).closedSince(MOVED + week + 1)).toBe(MOVED + 1);
  });

  it('ушёл — только его повод и только свой', () => {
    const rounds = new OwnRounds(MOVED);

    expect(rounds.isLeft(round('study-left'))).toBeTrue();
    expect(rounds.isLeft(round('study-ended'))).toBeFalse();
    expect(rounds.isLeft(round('study-left', MOVED - 1))).toBeFalse();
  });
});
