import { describe, expect, test } from 'bun:test';
import * as v from 'valibot';
import { StudentOutcomeSchema } from '../shared/campaign-fields';
import { ReviewCampaignArDef } from './review-campaign.ar';
import { ReviewCampaignState } from './review-campaign.state';

const UUIDS = {
  campaign: '11111111-1111-4111-8111-111111111111',
  scope: '22222222-2222-4222-8222-222222222222',
  subject: '77777777-7777-4777-8777-777777777777',
  mentor: '55555555-5555-4555-8555-555555555555',
  user1: '33333333-3333-4333-8333-333333333333',
  user2: '44444444-4444-4444-8444-444444444444',
};

/** Запись как в `campaigns.json`: даты числом, без `updatedAt` и `version`. */
function legacy(overrides: Record<string, unknown> = {}) {
  return {
    uuid: UUIDS.campaign,
    context: 'stream_fate',
    scopeId: UUIDS.scope,
    subjectId: UUIDS.subject,
    createdAt: Date.UTC(2026, 8, 20, 10),
    expiresAt: Date.UTC(2026, 8, 27, 10),
    participants: [UUIDS.user1, UUIDS.user2],
    payload: { subjectOutcome: 'completed_passed', mentorId: UUIDS.mentor },
    ...overrides,
  };
}

const parse = (input: unknown) => v.safeParse(ReviewCampaignArDef.state, input);

describe('ReviewCampaignState — форма', () => {
  test('схема state: валидно/невалидно', () => {
    const cases: [string, unknown, boolean][] = [
      [
        'старый контекст stream_ended',
        legacy({ context: 'stream_ended' }),
        false,
      ],
      ['прочий контекст exit', legacy({ context: 'exit' }), false],
      [
        'списочная форма participants со статусами',
        legacy({ participants: [{ userId: UUIDS.user1, role: 'student' }] }),
        false,
      ],
    ];
    for (const [name, record, ok] of cases) {
      expect({ name, ok: parse(record).success }).toEqual({ name, ok });
    }
  });
});

// Т3 Ф6 Д-6: снимок «как кончилась учёба» (`moduleOutcome?`, `leftBy?`) —
// необязательные поля payload. Прежняя запись читается новым кодом; новая —
// прежней схемой (откат): поля отбрасываются, остальное цело.
describe('ReviewCampaignState — снимок окончания учёбы (Д-6)', () => {
  const withSnapshot = (snapshot: Record<string, unknown>) =>
    legacy({
      updatedAt: Date.UTC(2026, 8, 20, 10),
      payload: {
        subjectOutcome: 'completed_not_passed',
        mentorId: UUIDS.mentor,
        ...snapshot,
      },
    });

  test('прежняя запись без полей — разбор успешен, полей нет', () => {
    const result = parse(legacy());

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.output.payload).toEqual({
      subjectOutcome: 'completed_passed',
      mentorId: UUIDS.mentor,
    });
  });

  test.each([
    ['moduleOutcome', { moduleOutcome: 'not_advanced' }],
    ['leftBy self', { leftBy: 'self' }],
    ['leftBy stopped', { leftBy: 'stopped' }],
  ])('новая запись с %s — читается, поле сохранено', (_, snapshot) => {
    const result = parse(withSnapshot(snapshot));

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.output.payload).toMatchObject(snapshot);
  });

  test('новая запись прежней схемой (копия до Т3 Ф6) — успех, поля отброшены', () => {
    /** Схема записи до Т3 Ф6: в payload только исход и ментор. */
    const previous = v.object({
      ...v.omit(ReviewCampaignState, ['payload']).entries,
      payload: v.object({
        subjectOutcome: StudentOutcomeSchema,
        mentorId: v.string(),
      }),
    });
    const result = v.safeParse(
      previous,
      withSnapshot({ moduleOutcome: 'unfinished', leftBy: 'stopped' }),
    );

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.output.payload).toEqual({
      subjectOutcome: 'completed_not_passed',
      mentorId: UUIDS.mentor,
    });
  });

  test.each([
    ['leftBy platform', { leftBy: 'platform' }],
    ['moduleOutcome чужое', { moduleOutcome: 'completed_passed' }],
  ])('%s — отказ схемы (хранится только словарь)', (_, snapshot) => {
    expect(parse(withSnapshot(snapshot)).success).toBe(false);
  });
});
