import { describe, expect, it } from 'bun:test';
import { ReviewCampaignAr } from './review-campaign.ar';
import { StudentFateDqs } from './student-fate.dqs';

// Проекция исхода и состава адресатов (бывш. #subjectOutcome / #participantIds ER).
const SUBJECT = '77777777-7777-4777-8777-777777777777';
const MENTOR = '66666666-6666-4666-8666-666666666666';
const LIVE = '22222222-2222-4222-8222-222222222222';
const DONE = '33333333-3333-4333-8333-333333333333';
const DROP = '44444444-4444-4444-8444-444444444444';
const NEVER = '88888888-8888-4888-8888-888888888888';
const UNFINISHED = '55555555-5555-4555-8555-555555555555';

const student = (
  userId: string,
  status:
    | 'enrolled'
    | 'active'
    | 'abandoned'
    | 'advanced'
    | 'not_advanced'
    | 'unfinished',
  neverStarted = false,
) => ({
  studentId: crypto.randomUUID(),
  userId,
  status,
  neverStarted,
  inProgress: status === 'enrolled' || status === 'active',
});

const members = (subject = student(SUBJECT, 'advanced')) => ({
  mentorId: MENTOR,
  students: [
    subject,
    student(LIVE, 'active'),
    student(DONE, 'not_advanced'),
    student(UNFINISHED, 'unfinished'),
    student(DROP, 'abandoned'),
    student(NEVER, 'abandoned', true),
  ],
});

describe('StudentFateDqs.forCompleted', () => {
  it.each([
    ['advanced', 'completed_passed'],
    ['not_advanced', 'completed_not_passed'],
    ['unfinished', 'completed_not_passed'],
  ] as const)('исход %s → %s', (outcome, expected) => {
    expect(
      new StudentFateDqs(members()).forCompleted({
        userId: SUBJECT,
        outcome,
      }).outcome,
    ).toBe(expected);
  });

  it('участники: завершившиеся (в том числе не прошедшие) и ещё учащиеся, без субъекта и без abandoned (порядок состава)', () => {
    expect(
      new StudentFateDqs(members()).forCompleted({
        userId: SUBJECT,
        outcome: 'advanced',
      }).participantIds,
    ).toEqual([LIVE, DONE, UNFINISHED]);
  });
});

// Т3 Ф6 Д-4: снимок «как кончилась учёба» — итог модуля из события
// «завершил», кто закончил — из события «ушёл» (сам или «перестал учиться»).
describe('StudentFateDqs — как кончилась учёба', () => {
  it.each(['advanced', 'not_advanced', 'unfinished'] as const)(
    'forCompleted(%s) → moduleOutcome тот же, leftBy нет',
    (outcome) => {
      const fate = new StudentFateDqs(members()).forCompleted({
        userId: SUBJECT,
        outcome,
      });
      expect(fate.moduleOutcome).toBe(outcome);
      expect(fate).not.toHaveProperty('leftBy');
    },
  );

  it.each([
    ['self', 'self'],
    ['platform', 'stopped'],
    ['mentor', 'stopped'],
  ] as const)(
    'forAbandoned(who: %s) → leftBy %s, moduleOutcome нет',
    (who, leftBy) => {
      const fate = new StudentFateDqs(members()).forAbandoned({
        userId: SUBJECT,
        who,
      });
      expect(fate.leftBy).toBe(leftBy);
      expect(fate).not.toHaveProperty('moduleOutcome');
    },
  );
});

describe('StudentFateDqs.forAbandoned', () => {
  it('participants всегда пуст (адресат только ментор)', () => {
    expect(
      new StudentFateDqs(members()).forAbandoned({
        userId: SUBJECT,
        who: 'self',
      }).participantIds,
    ).toEqual([]);
  });

  it('субъект никогда не начинал (neverStarted) → never_started', () => {
    const m = members(student(SUBJECT, 'abandoned', true));
    expect(
      new StudentFateDqs(m).forAbandoned({ userId: SUBJECT, who: 'self' })
        .outcome,
    ).toBe('never_started');
  });

  it('иначе → dropped; субъекта нет в составе → dropped', () => {
    const m = members(student(SUBJECT, 'abandoned', false));
    expect(
      new StudentFateDqs(m).forAbandoned({ userId: SUBJECT, who: 'self' })
        .outcome,
    ).toBe('dropped');
    expect(
      new StudentFateDqs(m).forAbandoned({
        userId: '99999999-9999-4999-8999-999999999999',
        who: 'self',
      }).outcome,
    ).toBe('dropped');
  });
});

// Страж согласия двух источников вида судьбы: ER берёт вид из имени события
// (`completed` → completed, `abandoned` → left), Ar выводит его из исхода DQS.
// Гонка реакций (leave-return Ф3, ответ на стоп): `enrolled` повторной записи
// в наборе или `reinstated` может обогнать создание окна «ушёл» — состав
// читается уже после, и запись события в нём снова не «ушёл».
describe('StudentFateDqs.stillLeft — запись события всё ещё «ушёл»', () => {
  it('запись события в составе — abandoned → да', () => {
    const left = student(SUBJECT, 'abandoned');

    expect(
      new StudentFateDqs(members(left)).stillLeft({
        studentId: left.studentId,
      }),
    ).toBe(true);
  });

  it.each(['enrolled', 'active'] as const)(
    'запись события в составе — %s (записался снова, возвращён) → нет',
    (status) => {
      const back = student(SUBJECT, status);

      expect(
        new StudentFateDqs(members(back)).stillLeft({
          studentId: back.studentId,
        }),
      ).toBe(false);
    },
  );

  it('записи события нет в составе → да (как раньше: окно «забросил»)', () => {
    expect(
      new StudentFateDqs(members()).stillLeft({
        studentId: crypto.randomUUID(),
      }),
    ).toBe(true);
  });
});

describe('StudentFateDqs.hasReturned — ушедший снова в потоке', () => {
  it.each([
    ['зачислен снова', ['enrolled'], true],
    ['учится', ['active'], true],
    ['старая запись «ушёл», новая учится', ['abandoned', 'active'], true],
    ['ушёл', ['abandoned'], false],
    ['записей нет', [], false],
  ] as const)('%s', (_, statuses, isBack) => {
    const rows = statuses.map((status) => student(SUBJECT, status));
    const other = student(crypto.randomUUID(), 'active');

    const view = { mentorId: MENTOR, students: [...rows, other] };

    expect(new StudentFateDqs(view).hasReturned(SUBJECT)).toBe(isBack);
  });
});

describe('StudentFateDqs: исход даёт вид судьбы кампании', () => {
  const kindOf = (
    outcome: ReturnType<StudentFateDqs['forCompleted']>['outcome'],
  ) =>
    ReviewCampaignAr.restore({
      uuid: crypto.randomUUID(),
      context: 'stream_fate',
      scopeId: LIVE,
      subjectId: SUBJECT,
      createdAt: 0,
      updatedAt: 0,
      version: 0,
      expiresAt: 1,
      participants: [],
      payload: { subjectOutcome: outcome, mentorId: MENTOR },
    }).fateKind();

  it.each(['advanced', 'not_advanced'] as const)(
    'forCompleted(%s) → вид completed',
    (outcome) => {
      const fates = new StudentFateDqs(members());
      expect(
        kindOf(fates.forCompleted({ userId: SUBJECT, outcome }).outcome),
      ).toBe('completed');
    },
  );

  it('forAbandoned (dropped и never_started) → вид left', () => {
    const dropped = new StudentFateDqs(
      members(student(SUBJECT, 'abandoned', false)),
    ).forAbandoned({ userId: SUBJECT, who: 'self' });
    const never = new StudentFateDqs(
      members(student(SUBJECT, 'abandoned', true)),
    ).forAbandoned({ userId: SUBJECT, who: 'self' });
    expect(kindOf(dropped.outcome)).toBe('left');
    expect(kindOf(never.outcome)).toBe('left');
  });
});
