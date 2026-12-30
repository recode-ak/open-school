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

  it('открыт раньше мига переноса — перенесённый: о нём не говорят; в самый миг — свой', () => {
    const rounds = new OwnRounds(MOVED);

    expect(rounds.has(round('study-ended', MOVED - 1))).toBeFalse();
    expect(rounds.has(round('study-ended'))).toBeTrue();
  });

  it('ушёл — только его повод и только свой', () => {
    const rounds = new OwnRounds(MOVED);

    expect(rounds.isLeft(round('study-left'))).toBeTrue();
    expect(rounds.isLeft(round('study-ended'))).toBeFalse();
    expect(rounds.isLeft(round('study-left', MOVED - 1))).toBeFalse();
  });
});
