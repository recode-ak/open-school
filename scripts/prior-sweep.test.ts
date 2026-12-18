import { describe, expect, it } from 'bun:test';
import type { PriorChain, PriorIdle, PriorSend } from './pause-preview.types';
import { PriorSweep } from './prior-sweep';

// Прежнее правило обхода (`v0.28.0`) на входе без файлов: пороги 5 / 7 / 2
// и обход 19:00 UTC — константы файла, а не нового кода.

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** Момент расчёта: 15.01.2027 12:00 UTC; первый обход — 19:00 того же дня. */
const AT = Date.UTC(2027, 0, 15, 12);
const SWEEP = AT + 7 * HOUR;
const TERM = 30;

const STUDENT = 'inactivity_warn_student';
const MENTOR = 'inactivity_warn_mentor';
const marks = (...kinds: string[]): PriorChain['notices'] =>
  kinds.map((kind) => ({ kind, sentAt: AT - DAY }));

/** Простой, который к обходу длится `days` суток. */
const idle = (days: number, extra: Partial<PriorIdle> = {}): PriorIdle => ({
  goes: true,
  since: SWEEP - days * DAY,
  enrolledAt: SWEEP - 100 * DAY,
  termDays: TERM,
  chain: { notices: [] },
  ...extra,
});
const chain = (extra: Partial<PriorChain>): PriorChain => ({
  notices: [],
  ...extra,
});
const night = (input: PriorIdle) => PriorSweep.of(input).firstNight(AT);

describe('PriorSweep.firstNight — момент и дни', () => {
  it('обход — ближайший 19:00 UTC не раньше момента; дни — полные сутки до него', () => {
    const result = night(idle(6));

    expect(result.sweepAt).toBe(SWEEP);
    expect(result.days).toBe(6);
  });

  it('момент ровно в обход — этот же обход; после — следующий', () => {
    expect(PriorSweep.sweepAfter(SWEEP)).toBe(SWEEP);
    expect(PriorSweep.sweepAfter(SWEEP + 1)).toBe(SWEEP + DAY);
  });
});

describe('PriorSweep.firstNight — «Учёба стоит» и «не занимается» (5 / 7 дней)', () => {
  it.each<[string, number, Partial<PriorIdle>, PriorSend[]]>([
    ['4 дня — ничего', 4, {}, []],
    ['5 дней — «Учёба стоит»', 5, {}, ['stalled']],
    ['6 дней — без «не занимается»', 6, {}, ['stalled']],
    ['7 дней — с «не занимается»', 7, {}, ['stalled', 'idle']],
    [
      'отметка студенту — без «Учёба стоит»',
      7,
      { chain: chain({ notices: marks(STUDENT) }) },
      ['idle'],
    ],
    [
      'отметка ментору, срок «Напомнить позже» вышел — снова «не занимается»',
      7,
      {
        chain: chain({
          notices: marks(STUDENT, MENTOR),
          mentorKeep: { at: AT - DAY, until: SWEEP - HOUR },
        }),
      },
      ['idle'],
    ],
    [
      'отметка ментору, срок не вышел — ничего',
      7,
      {
        chain: chain({
          notices: marks(STUDENT, MENTOR),
          mentorKeep: { at: AT - DAY, until: SWEEP + HOUR },
        }),
      },
      [],
    ],
  ])('%s', (_, days, extra, sends) => {
    expect(night(idle(days, extra)).sends).toEqual(sends);
  });
});

describe('PriorSweep.firstNight — цепочка срока', () => {
  const noted = chain({ notices: marks(STUDENT, MENTOR) });

  it('срок − 1 день — без предупреждения; срок — с предупреждением и записью через 4 дня', () => {
    const before = night(idle(TERM - 1, { chain: noted }));
    const reached = night(idle(TERM, { chain: noted }));

    expect(before.sends).toEqual([]);
    expect(reached.sends).toEqual(['lapseWarning']);
    expect(reached.recordAt).toBe(SWEEP + 4 * DAY);
  });

  it('предупреждение студенту 2 дня назад, ментору нет — «скоро запишем» ментору', () => {
    const result = night(
      idle(TERM + 5, {
        chain: chain({
          notices: marks(STUDENT, MENTOR),
          lapseWarnings: { studentAt: SWEEP - 2 * DAY },
        }),
      }),
    );

    expect(result.sends).toEqual(['lapseReported']);
  });

  it('предупреждение ментору 2 дня назад — запись, остального нет', () => {
    const result = night(
      idle(TERM + 5, {
        chain: chain({
          notices: [],
          lapseWarnings: {
            studentAt: SWEEP - 4 * DAY,
            mentorAt: SWEEP - 2 * DAY,
          },
        }),
      }),
    );

    expect(result.sends).toEqual(['record']);
    expect(result.recordAt).toBe(SWEEP);
  });

  it('предупреждения есть, а простой стал меньше срока — тихий сброс, ничего', () => {
    const result = night(
      idle(TERM - 1, {
        chain: chain({
          notices: marks(STUDENT, MENTOR),
          lapseWarnings: { studentAt: SWEEP - 3 * DAY },
        }),
      }),
    );

    expect(result.sends).toEqual([]);
  });
});

describe('PriorSweep.firstNight — границы цепочки срока', () => {
  const noted = chain({ notices: marks(STUDENT, MENTOR) });

  it('ровно в срок предупреждения действительны: ментору 2 дня назад — запись', () => {
    const result = night(
      idle(TERM, {
        chain: {
          ...noted,
          lapseWarnings: {
            studentAt: SWEEP - 4 * DAY,
            mentorAt: SWEEP - 2 * DAY,
          },
        },
      }),
    );

    expect(result.sends).toEqual(['record']);
  });

  it('ровно в срок предупреждение студенту 2 дня назад — ментору, не сброс', () => {
    const result = night(
      idle(TERM, {
        chain: { ...noted, lapseWarnings: { studentAt: SWEEP - 2 * DAY } },
      }),
    );

    expect(result.sends).toEqual(['lapseReported']);
  });

  it('предупреждение студенту 1 день назад, ментору нет — рано', () => {
    const result = night(
      idle(TERM + 5, {
        chain: { ...noted, lapseWarnings: { studentAt: SWEEP - DAY } },
      }),
    );

    expect(result.sends).toEqual([]);
  });

  it('срок «Напомнить позже» вышел ровно в обход — «не занимается»', () => {
    const result = night(
      idle(7, {
        chain: chain({
          notices: marks(STUDENT, MENTOR),
          mentorKeep: { at: AT - DAY, until: SWEEP },
        }),
      }),
    );

    expect(result.sends).toEqual(['idle']);
  });
});

describe('PriorSweep.firstNight — недействительные предупреждения и повтор ментору', () => {
  const noted = chain({ notices: marks(STUDENT, MENTOR) });

  it('срок подняли: предупреждения есть, простой меньше срока — тихий сброс, запись — по новой цепочке', () => {
    const result = night(
      idle(TERM - 1, {
        chain: {
          ...noted,
          lapseWarnings: {
            studentAt: SWEEP - 4 * DAY,
            mentorAt: SWEEP - 2 * DAY,
          },
        },
      }),
    );

    expect(result.sends).toEqual([]);
    expect(result.recordAt).toBe(SWEEP + 5 * DAY);
  });

  it('срок «Напомнить позже» вышел, но отметка ментора новее решения — повтора нет', () => {
    const result = night(
      idle(7, {
        chain: chain({
          notices: marks(STUDENT, MENTOR),
          mentorKeep: { at: AT - 2 * DAY, until: SWEEP - HOUR },
        }),
      }),
    );

    expect(result.sends).toEqual([]);
  });

  it('нет начала простоя, дней не меньше срока — цепочки срока нет', () => {
    const result = night({
      goes: true,
      enrolledAt: SWEEP - (TERM + 10) * DAY,
      termDays: TERM,
      chain: noted,
    });

    expect(result.sends).toEqual([]);
    expect(result.recordAt).toBeUndefined();
  });
});

describe('PriorSweep.firstNight — простоя нет и нет начала', () => {
  it('простой не идёт — ничего, записи нет', () => {
    const result = night(idle(40, { goes: false }));

    expect(result.sends).toEqual([]);
    expect(result.recordAt).toBeUndefined();
  });

  it('нет начала простоя — дни от зачисления, записи нет', () => {
    const result = night({
      goes: true,
      enrolledAt: SWEEP - 6 * DAY,
      termDays: TERM,
      chain: { notices: [] },
    });

    expect(result.days).toBe(6);
    expect(result.sends).toEqual(['stalled']);
    expect(result.recordAt).toBeUndefined();
  });
});
