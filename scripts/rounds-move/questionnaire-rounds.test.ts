import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { RoundsMoveRun } from '../rounds-move';
import { QuestionnaireRounds } from './questionnaire-rounds';
import {
  answers,
  day,
  EXPORTED_AT,
  oldQuestionnaire,
  SCHOOL_POLIS,
  TEST_COURSE,
} from './rounds-move.test-kit';
import type { OldQuestionnaire } from './rounds-move.types';

const ID = testUuid('анкета');
const moved = (over: Partial<OldQuestionnaire>) =>
  new QuestionnaireRounds(
    [oldQuestionnaire('анкета', 'желающий', over)],
    RoundsMoveRun.placesOf(SCHOOL_POLIS),
    EXPORTED_AT,
  ).moved();
const only = (over: Partial<OldQuestionnaire>) => {
  const { rounds, refusals } = moved(over);
  expect(refusals).toEqual([]);
  return rounds[0]?.round;
};
const BEGUN = answers(day(3), { experience_level: 'novice' });

describe('QuestionnaireRounds', () => {
  it('персональная любая: законченная, идущая, прерванная, стёртая без ответов', () => {
    const over = { status: 'abandoned', abandonReason: 'timeout' } as const;
    const all = [
      only({}),
      only({ status: 'in_progress', answers: BEGUN }),
      only({ ...over, answers: BEGUN }),
      only({ ...over, answers: [] }),
    ];

    expect(all.map((round) => round?.personal)).toEqual(all.map(() => true));
  });

  it('законченная: закрыта всеми в день «Готово», строка — id анкеты', () => {
    const round = only({ completedAt: day(4) } as Partial<OldQuestionnaire>);

    expect(round).toMatchObject({
      polisId: SCHOOL_POLIS,
      occasion: { kind: 'course-wish', key: TEST_COURSE },
      openedAt: day(3),
      closed: { by: 'all', at: day(4) },
      answers: [{ askedId: ID, finishedAt: day(4) }],
    });
    expect(round?.asked).toEqual([
      { askedId: ID, personId: expect.any(String), sheet: 'course' },
    ]);
    expect(round).not.toHaveProperty('expiresAt');
  });

  it('идущая: открыта, внутри черновик, задача прежняя', () => {
    const round = only({ status: 'in_progress', answers: BEGUN });

    expect(round).not.toHaveProperty('closed');
    expect(round?.asked[0]?.task).toEqual({
      kind: 'questionnaire.complete',
      key: ID,
    });
    expect(round?.answers).toHaveLength(1);
    expect(round?.answers[0]).not.toHaveProperty('finishedAt');
  });

  it('прерванная: закрыта приложением с причиной, задачи нет', () => {
    const over = { status: 'abandoned', answers: BEGUN } as const;
    const self = only({ ...over, abandonReason: 'by_user', updatedAt: day(6) });
    const idle = only({ ...over, abandonReason: 'timeout' });

    expect(self?.closed).toEqual({
      by: 'app',
      at: day(6),
      reason: 'Желающий прервал анкету',
    });
    expect(self?.asked[0]).not.toHaveProperty('task');
    // День правки прежние записи не всегда хранили: тогда — последний ответ
    expect(idle?.closed).toEqual({
      ...{ by: 'app', at: BEGUN[0]?.answeredAt as number },
      reason: 'Анкету долго не продолжали',
    });
  });

  it('законченная без ответа на показанный вопрос — отказ', () => {
    expect(moved({ answers: BEGUN })).toEqual({
      rounds: [],
      refusals: [
        { id: ID, why: 'goal_text: нет ответа; study_format: нет ответа' },
      ],
    });
  });

  it('ответ, которому записи верить нельзя, — отказ, а не потеря', () => {
    const told = {
      goal_text: ['text', 'Цель'],
      study_format: 'evening',
    } as const;
    const guru = answers(day(3), { experience_level: 'guru', ...told });

    expect(moved({ answers: guru })).toEqual({
      rounds: [],
      refusals: [{ id: ID, why: 'experience_level: такого варианта нет' }],
    });
  });

  it('закончена раньше последнего ответа — отказ', () => {
    const early = { completedAt: day(3, 1) } as Partial<OldQuestionnaire>;

    expect(moved(early).refusals).toEqual([
      {
        id: ID,
        why: 'polis не примет: «Готово» раньше, чем ответ на goal_text; polis не примет: «Готово» раньше, чем ответ на study_format',
      },
    ]);
  });

  it('ответ длиннее, чем хранит polis, — отказ: названо поле, а не слова', () => {
    const told = { experience_level: 'novice', study_format: 'evening' };
    const long = answers(day(3), {
      ...told,
      goal_text: ['text', 'а'.repeat(4001)],
    });

    expect(moved({ answers: long }).refusals).toEqual([
      { id: ID, why: 'polis не примет: ответ на goal_text: said.words' },
    ]);
  });
});
