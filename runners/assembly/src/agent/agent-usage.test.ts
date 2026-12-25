import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { QUESTIONS_PER_DAY } from '@o-scl/domain';
import { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import { LocalZone } from '@o-scl/kernel';
import { CoreErrors, GuestCaller, ok, UserCaller } from 'dmg-core';
import { TempDir } from 'dmg-core/testing';
import { SilentLogger } from '../testing/silent-logger';
import { ASKED_BY } from './agent-request.fixture';
import { AgentUsage } from './agent-usage';
import type { AgentUsageSpec } from './agent-usage.types';
import { AgentUsageFile } from './agent-usage-file';

/** Пятница, 05:00 UTC — между пиками, день школы 25 декабря. */
const AT = Date.UTC(2026, 11, 25, 5);

describe('AgentUsage', () => {
  let tmp: TempDir;
  let logger: SilentLogger;
  let file: AgentUsageFile;
  let time: number;

  const usageOf = (over: Partial<AgentUsageSpec> = {}) =>
    new AgentUsage({
      file,
      clock: () => time,
      zone: LocalZone.of('Asia/Oral'),
      logger,
      callers: () => ({ resolve: async () => ok(new GuestCaller()) }),
      studies: async () => false,
      ...over,
    });
  /** Узнаёт человека без ролей. */
  const person = () => ({
    resolve: async () =>
      ok(
        new UserCaller(
          OpenSchoolSubject.of({
            account: { uuid: ASKED_BY, name: 'Андрей' },
            school: [],
          }),
        ),
      ),
  });
  const day = (key = '2026-12-25') => file.read((state) => state.days[key]);

  beforeEach(() => {
    tmp = TempDir.create('agent-usage-');
    logger = new SilentLogger();
    file = new AgentUsageFile(tmp.file('usage.json'), logger);
    time = AT;
  });
  afterEach(() => tmp.dispose());

  test('вопросы разом на границе: принято ровно 20, остальные — отказы', async () => {
    const usage = usageOf();
    const answers = await Promise.all(
      Array.from({ length: QUESTIONS_PER_DAY + 5 }, () => usage.ask(ASKED_BY)),
    );
    expect(answers.filter((one) => one === 'open')).toHaveLength(20);
    expect(answers.filter((one) => one === 'limit')).toHaveLength(5);
    expect((await day())?.people[ASKED_BY]).toEqual({
      group: 'guest',
      questions: 20,
      refusals: 5,
    });
  });

  test('к ответу «можно» вопрос уже на диске', async () => {
    await usageOf().ask(ASKED_BY);
    const saved = await Bun.file(tmp.file('usage.json')).json();
    expect(saved.days['2026-12-25'].people[ASKED_BY].questions).toBe(1);
  });

  test('живая запись — студент; не прочиталась — гость, запись в лог без текста ошибки', async () => {
    await usageOf({ callers: person, studies: async () => true }).ask(ASKED_BY);
    expect((await day())?.people[ASKED_BY]?.group).toBe('student');

    const broken = usageOf({
      callers: person,
      studies: async () => {
        throw new TypeError('тайное');
      },
    });
    expect(await broken.ask(ASKED_BY)).toBe('open');
    expect((await day())?.people[ASKED_BY]?.group).toBe('guest');
    expect(JSON.stringify(logger.records)).toContain('TypeError');
    expect(JSON.stringify(logger.records)).not.toContain('тайное');
  });

  test('спросивший не распознан: отказ или бросок — unknown, вопрос не посчитан', async () => {
    const silent = usageOf({
      callers: () => ({
        resolve: async () =>
          CoreErrors.SERVICE_UNAVAILABLE.err({ service: 'user' }),
      }),
    });
    expect(await silent.ask(ASKED_BY)).toBe('unknown');
    expect(JSON.stringify(logger.records)).toContain('SERVICE_UNAVAILABLE');
    const broken = usageOf({
      callers: () => ({
        resolve: async () => {
          throw new TypeError('тайное');
        },
      }),
    });
    expect(await broken.ask(ASKED_BY)).toBe('unknown');
    expect(await day()).toBeUndefined();
    expect(JSON.stringify(logger.records)).toContain('TypeError');
    // Порог в Telegram у источника свой — по этому имени.
    expect(logger.records.map(({ source }) => source)).toEqual([
      'agent-usage',
      'agent-usage',
    ]);
    expect(JSON.stringify(logger.records)).not.toContain('тайное');
  });

  test('неудачи и расход складываются в день школы', async () => {
    const usage = usageOf();
    await usage.failed();
    await usage.spent({ hit: 1_000_000, miss: 1_000_000, output: 1_000_000 });
    await usage.spent({ hit: 1, miss: 2, output: 3 });
    // 19:00 UTC — полночь школы.
    time = Date.UTC(2026, 11, 25, 19);
    await usage.failed();
    await usage.failed();

    const first = await day();
    expect(first?.failures).toBe(1);
    expect(first?.tokens).toEqual({
      hit: 1_000_001,
      miss: 1_000_002,
      output: 1_000_003,
    });
    expect(first?.usd).toBeCloseTo(0.753, 4);
    expect((await day('2026-12-26'))?.failures).toBe(2);
  });
});
