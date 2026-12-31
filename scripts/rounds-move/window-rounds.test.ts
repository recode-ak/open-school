import { describe, expect, it } from 'bun:test';
import { RoundOpening } from '@o-scl/be-peer-review';
import { ExpiryHours, RoundTerm } from '@o-scl/domain/peer-review/contract';
import type { OpenRoundUcDef } from '@o-scl/domain/questionnaires/contract';
import type { StudyEnding } from '@o-scl/domain/stream/contract';
import { LocalZone } from '@o-scl/kernel';
import { type InputOf, ok } from 'dmg-core';
import { expectOk, testUuid } from 'dmg-core/testing';
import { RoundsMoveRun } from '../rounds-move';
import {
  day,
  EXPORTED_AT,
  MENTOR,
  oldReview,
  oldWindow,
  person,
  SCHOOL_POLIS,
  STREAM,
} from './rounds-move.test-kit';
import type { OldReview, OldWindow } from './rounds-move.types';
import { WindowRounds } from './window-rounds';

const [ME, MATE] = [person('студент'), person('соученик')];
const WINDOW = oldWindow('окно', 'студент', { participants: [MATE] });
const ABOUT_ME = {
  authorId: MENTOR,
  recipientId: ME,
  direction: 'mentor_student',
} as const;
const ABOUT_MENTOR = {
  authorId: ME,
  recipientId: MENTOR,
  direction: 'student_mentor',
} as const;
const ABOUT_MATE = {
  authorId: ME,
  recipientId: MATE,
  direction: 'student_student',
} as const;

const moved = (reviews: OldReview[], windows = [WINDOW], now = EXPORTED_AT) =>
  new WindowRounds(
    { windows, reviews },
    RoundsMoveRun.placesOf(SCHOOL_POLIS),
    now,
  ).moved();
const only = (reviews: OldReview[]) => {
  const { rounds, refusals } = moved(reviews);
  expect(refusals).toEqual([]);
  return rounds[0]?.round;
};

describe('WindowRounds', () => {
  it('написали обо всех — кончили люди, днём последнего отзыва', () => {
    const round = only([
      oldReview('а', WINDOW, { ...ABOUT_MATE, createdAt: day(4) }),
      oldReview('б', WINDOW, { ...ABOUT_ME, createdAt: day(2) }),
      oldReview('в', WINDOW, { ...ABOUT_MENTOR, createdAt: day(3) }),
    ]);

    expect(round?.closed).toEqual({ by: 'all', at: day(4) });
    expect(round?.answers.map((it) => it.finishedAt)).toEqual([day(2), day(4)]);
  });

  it('автор написал не всем — его ответ закончен последним отзывом, окно — сроком', () => {
    const round = only([
      oldReview('а', WINDOW, { ...ABOUT_MATE, createdAt: day(4) }),
    ]);

    expect(round?.closed).toEqual({ by: 'expired', at: WINDOW.expiresAt });
    expect(round?.expiresAt).toBe(WINDOW.expiresAt);
    expect(round?.answers).toHaveLength(1);
    expect(round?.answers[0]?.finishedAt).toBe(day(4));
  });

  it('слова — в порядке листа, а не дней; закончен днём последнего', () => {
    const second = person('второй соученик');
    const window = { ...WINDOW, participants: [MATE, second] };
    const { rounds } = moved(
      [
        oldReview('а', window, {
          ...{ ...ABOUT_MATE, recipientId: second, createdAt: day(2) },
        }),
        oldReview('б', window, { ...ABOUT_MATE, createdAt: day(3) }),
        oldReview('в', window, { ...ABOUT_MENTOR, createdAt: day(4) }),
      ],
      [window],
    );
    const [answer] = rounds[0]?.round.answers ?? [];

    expect(answer?.said.map(({ personId }) => personId)).toEqual([
      ...[MENTOR, MATE, second],
    ]);
    expect(answer?.finishedAt).toBe(day(4));
  });

  it('соученик в окне назван дважды — отказ: polis такой круг не примет', () => {
    const window = { ...WINDOW, participants: [MATE, MATE] };
    const { rounds, refusals } = moved([], [window]);

    expect(rounds).toEqual([]);
    expect(refusals.map(({ id }) => id)).toEqual([WINDOW.uuid]);
    expect(refusals[0]?.why).toStartWith('polis не примет: ');
  });

  it('отзыв другого потока, чем его окно, — отказ', () => {
    const scopeId = person('другой поток');
    const review = oldReview('а', WINDOW, { ...ABOUT_ME, scopeId });

    expect(moved([review])).toEqual({
      rounds: [],
      refusals: [{ id: review.uuid, why: 'поток отзыва не тот, что у окна' }],
    });
  });

  it('отзыв написан после конца окна — отказ', () => {
    const late = { ...ABOUT_ME, createdAt: WINDOW.expiresAt + 1 };
    const { refusals } = moved([oldReview('а', WINDOW, late)]);

    expect(refusals).toEqual([
      {
        id: WINDOW.uuid,
        why: 'polis не примет: конец круга раньше, чем «Готово»',
      },
    ]);
  });

  it('день отзыва — когда написан, а не когда поправлен', () => {
    const late = { createdAt: day(2), updatedAt: day(5) };
    const round = only([oldReview('а', WINDOW, { ...ABOUT_ME, ...late })]);

    expect(round?.answers[0]?.said[0]?.at).toBe(day(2));
  });

  it('окно закрывается в миг срока; до него — отказ', () => {
    expect(moved([], [WINDOW], WINDOW.expiresAt).rounds).toHaveLength(1);
    expect(moved([], [WINDOW], WINDOW.expiresAt - 1)).toEqual({
      ...{
        rounds: [],
        refusals: [{ id: WINDOW.uuid, why: 'окно ещё открыто' }],
      },
    });
  });

  it.each<[string, Partial<OldReview>]>([
    ['адресата в окне нет', { ...ABOUT_MATE, recipientId: person('чужой') }],
    ['автора в окне нет', { ...ABOUT_ME, authorId: person('чужой') }],
    ['соученик автором не бывает', { ...ABOUT_MENTOR, authorId: MATE }],
    ['роль не та', { ...ABOUT_MATE, direction: 'student_mentor' }],
  ])('%s — отказ по id отзыва, без слов', (_, over) => {
    const review = oldReview('чужой', WINDOW, { ...ABOUT_ME, ...over });

    expect(moved([review])).toEqual({
      rounds: [],
      refusals: [
        { id: review.uuid, why: 'автор или адресат отзыва не из его окна' },
      ],
    });
  });

  it('второй отзыв о том же и отзыв без окна — отказ', () => {
    const [first, second] = ['а', 'б'].map((id) =>
      oldReview(id, WINDOW, ABOUT_ME),
    ) as [OldReview, OldReview];
    const lost = oldReview('в', oldWindow('нет такого', 'студент'), ABOUT_ME);
    const { refusals } = moved([first, second, lost]);

    expect(refusals.map(({ why }) => why)).toEqual([
      'окна этого отзыва нет',
      'второй отзыв о том же',
    ]);
    expect(refusals[0]?.id).toBe(lost.uuid);
  });

  it('слова, которых polis не примет, — отказ: названо поле, а не слова', () => {
    const text = 'секрет\tс табуляцией';
    const { refusals } = moved([oldReview('а', WINDOW, { ...ABOUT_ME, text })]);

    expect(refusals).toEqual([
      { id: WINDOW.uuid, why: 'polis не примет: ответ на text: said.words' },
    ]);
  });
});

describe('перенесённое окно и новый круг о той же учёбе', () => {
  const places = RoundsMoveRun.placesOf(SCHOOL_POLIS);
  const RECORD = testUuid('запись студента');
  const about = { streamId: STREAM, userId: ME, studentId: RECORD };

  /** Круг, который открыла бы школа, кончись эта учёба сегодня. */
  const opened = async (ending: StudyEnding, at: number) => {
    const asked: InputOf<typeof OpenRoundUcDef>[] = [];
    const student = { neverStarted: false, inProgress: false };
    const opening = new RoundOpening({
      members: async () =>
        ok({
          mentorId: MENTOR,
          students: [
            {
              ...{ ...student, studentId: RECORD, userId: ME },
              status: ending.kind === 'abandoned' ? 'abandoned' : 'advanced',
            },
          ],
        }),
      openRound: async (input) => {
        asked.push(input);
        return ok({ opened: true });
      },
      polisOf: places.polisOf,
      roundIdsOf: places.reviewIds,
      term: new RoundTerm(new ExpiryHours(LocalZone.of('Asia/Almaty'))),
    });
    expect(expectOk(await opening.open(ending, at))).toBe('opened');
    return asked[0];
  };

  it.each<[string, StudyEnding, OldWindow['payload']]>([
    [
      'закончил',
      {
        ...{ ...about, kind: 'completed', outcome: 'advanced' },
      },
      {
        ...{ subjectOutcome: 'completed_passed', mentorId: MENTOR },
        moduleOutcome: 'advanced',
      },
    ],
    [
      'ушёл',
      { ...about, kind: 'abandoned', who: 'self' },
      { subjectOutcome: 'dropped', mentorId: MENTOR, leftBy: 'self' },
    ],
  ])(
    '%s — `refs` одинаковые: день учёбы — миг открытия окна',
    async (_, ending, payload) => {
      const window = oldWindow('то же', 'студент', { payload });
      const { rounds } = moved([], [window]);
      const [{ round } = { round: undefined }] = rounds;
      const fresh = await opened(ending, window.createdAt);

      expect(round?.refs).toEqual({ ...fresh?.refs });
      expect(round?.refs?.settledAt).toBe(String(window.createdAt));
      expect(round?.roundId).toBe(fresh?.roundId ?? '');
    },
  );
});
