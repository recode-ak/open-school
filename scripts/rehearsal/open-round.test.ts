import { afterEach, describe, expect, it, setDefaultTimeout } from 'bun:test';
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_FILES, USERS_COPY_FILE } from '@o-scl/assembly';
import { COURSE_QUESTIONNAIRE_TASK_KINDS } from '@o-scl/domain/wish/contract';
import { useTempDir } from 'dmg-core/testing';
import { LIVE_POLIS_TIMEOUT_MS } from '../rounds-move/live-polis.test-kit';
import { MovedWorld } from '../rounds-move/moved-world.test-kit';
import { PolisRounds } from '../rounds-move/polis-rounds';
import {
  COURSE,
  person,
  SCHOOL_POLIS,
  sample,
} from '../rounds-move/rounds-move.test-kit';
import type { OldRecords } from '../rounds-move/rounds-move.types';
import { SchoolTasks } from '../school-tasks';
import { memoryIo } from '../script-io.test-kit';
import { WishRoundStep } from './open-round';
import { TRIAL_WORDS } from './trial-answer';

// Новый круг на копии: им проверяют возврат, когда людей на копии нет.

setDefaultTimeout(LIVE_POLIS_TIMEOUT_MS);

const COURSES = join(import.meta.dir, '../../data/fixtures/courses');
const KIND = COURSE_QUESTIONNAIRE_TASK_KINDS.questionnaire;

const dir = useTempDir('rehearsal-open-round-');
let started: MovedWorld | undefined;
afterEach(async () => {
  await started?.polis.stop();
  started = undefined;
});

/** Все анкеты — раньше окон: последним в списке кругов polis — окно. */
const windowsLast = (): OldRecords => {
  const { questionnaires, ...rest } = sample();
  const earlier = (_: string, it: unknown) =>
    typeof it === 'number' && it > 1e12 ? it - 100 * 86_400_000 : it;
  const moved = JSON.parse(JSON.stringify(questionnaires), earlier);
  return { ...rest, questionnaires: moved };
};

/** Мир после `mark`; люди копии — `names`, по порядку. */
const start = async (names: readonly string[], records?: OldRecords) => {
  const world = await MovedWorld.start(dir(), records);
  started = world;
  await Bun.write(dir().file(DATA_FILES.member), '[]');
  cpSync(COURSES, dir().file('courses'), { recursive: true });
  const people = names.map((name, at) => ({
    ...{ uuid: person(name), name, telegramId: at + 1 },
    ...{ createdAt: 1, updatedAt: 1, version: 0 },
  }));
  await Bun.write(
    dir().file(USERS_COPY_FILE),
    JSON.stringify(people.map((user) => ({ user, at: 1 }))),
  );
  const run = async (live: string[] = [], more: string[] = []) => {
    const { io, out, err } = memoryIo();
    const ports = { io, live, polis: () => world.call };
    const args = [world.dbDir, '--polis', world.url, ...more];
    const code = await WishRoundStep.run(args, ports);
    return { code, out: out.join('\n'), err: err.join('\n') };
  };
  const rounds = () => new PolisRounds(world.call).all();
  const tasks = async () =>
    (await SchoolTasks.read(world.url, 'test')).count(KIND);
  const fill = () => run([], ['--finish']);
  return { world, run, fill, rounds, tasks };
};

describe('WishRoundStep', () => {
  it('«Хочу» школы: круг, желание и дело; back закрывает, и всё снимается', async () => {
    const { world, run, tasks } = await start(['новенькая'], windowsLast());
    const { code, out, err } = await run();
    expect({ code, err }).toEqual({ code: 0, err: '' });
    // Номер круга — и больше ничего
    const [, roundId = ''] =
      /^Открыт новый круг: ([\da-f-]{36})$/.exec(out) ?? [];
    expect((await world.plan()).out).toContain(
      'Новых кругов: 1 — окон 0, анкет 1; открытых: 1',
    );
    expect(await world.wishes('новенькая')).toEqual(['pending']);
    const opened = await new PolisRounds(world.call).round(roundId);
    // Полис школы — из перенесённых анкет, а не полис потока из окна отзывов
    expect(opened?.closed).toBeUndefined();
    expect(opened?.polisId).toBe(SCHOOL_POLIS);
    expect(await tasks()).toBe(1);

    expect(await world.back()).toMatchObject({ code: 0, err: '' });
    expect(await world.isClosed(roundId)).toBe(true);
    expect(await world.wishes('новенькая')).toEqual(['abandoned']);
    // Желание уже было — пусть и снятое: второй раз этого человека не берёт
    expect((await run()).code).toBe(1);
    expect(await world.wishes('новенькая')).toEqual(['abandoned']);
  });

  it('повтор второго круга не открывает', async () => {
    const { run, rounds } = await start(['новенькая', 'другая']);
    const { out } = await run();
    const before = await rounds();
    const again = await run();
    expect(again).toMatchObject({ code: 0, err: '' });
    expect(again.out).toBe(
      out.replace('Открыт новый круг', 'Новый круг уже есть'),
    );
    expect(await rounds()).toEqual(before);
  });

  it('у кого анкета открыта или желание есть — мимо, берёт следующего', async () => {
    const busy = MovedWorld.goingOn().asked[0]?.personId ?? '';
    const { world, run, tasks } = await start(['сомневающаяся', 'новенькая']);
    expect(busy).toBe(person('сомневающаяся'));
    expect((await run()).code).toBe(0);
    expect(await world.wishes('сомневающаяся')).toEqual([]);
    expect(await world.wishes('новенькая')).toEqual(['pending']);
    expect(await tasks()).toBe(1);
  });

  it('с ключом заполняет до «Готово»; возврат без счёта отказывает, со счётом — пропускает', async () => {
    const { world, fill, rounds, tasks } = await start(['новенькая']);
    const { code, out, err } = await fill();
    expect({ code, err }).toEqual({ code: 0, err: '' });
    // Номер круга — и ничего из ответов
    const [, roundId = ''] =
      /^Открыт новый круг: (\S{36})\nНовый круг заполнен: \1$/.exec(out) ?? [];
    const filled = await new PolisRounds(world.call).round(roundId);
    expect(filled).toMatchObject({ closed: { by: 'all' }, personal: true });
    expect(await world.wishes('новенькая')).toEqual(['confirmed']);
    expect(await tasks()).toBe(0);

    const before = await rounds();
    expect(await fill()).toEqual({
      ...{ code: 0, err: '', out: `Новый круг уже заполнен: ${roundId}` },
    });
    expect(await rounds()).toEqual(before);

    const refused = await world.back();
    expect(refused.code).toBe(1);
    expect(refused.err).toContain('--finished 1');
    expect((await world.back(['--finished', '1'])).code).toBe(0);
    expect(await world.wishes('новенькая')).toEqual(['confirmed']);
  });

  it('с ключом дозаполняет открытый круг с прежними вопросами: ветка, несколько, «Другое» словами', async () => {
    const { world, fill, rounds } = await start(['новенькая']);
    const { roundId, askedId } = await world.started('новенькая', {}, COURSE);
    const before = (await rounds()).length;
    expect(await fill()).toEqual({
      ...{ code: 0, err: '', out: `Новый круг заполнен: ${roundId}` },
    });
    expect(await rounds()).toHaveLength(before);
    expect(await world.wishes('новенькая')).toEqual(['confirmed']);
    const mine = await new PolisRounds(world.call).mine(
      askedId,
      person('новенькая'),
    );
    const steps = mine?.answer.steps ?? [];
    expect(steps.map(({ question }) => question)).toContain('base_days');
    expect(steps[0]?.said).toMatchObject({
      ...{ options: ['flyers', 'other'], clarify: { other: TRIAL_WORDS } },
    });
  });

  it('открыть некому — отказ, и кругов не прибавилось', async () => {
    const { run, rounds } = await start(['сомневающаяся']);
    const before = await rounds();
    const { code, err } = await run();
    expect(code).toBe(1);
    expect(err).toContain('Открыть новый круг некому');
    expect(await rounds()).toEqual(before);
  });

  it('рабочий каталог — отказ', async () => {
    const { world, run, rounds } = await start(['новенькая']);
    const before = await rounds();
    const { code, err } = await run([world.dbDir]);
    expect(code).toBe(1);
    expect(err).toContain('Не открыто ничего');
    expect(await rounds()).toEqual(before);
  });
});
