import { beforeEach, describe, expect, it } from 'bun:test';
import { statSync } from 'node:fs';
import type { StudyPastPlan, StudyPastVersion } from '@o-scl/be-stream';
import { ProjectErrors } from '@o-scl/domain/projects/contract';
import { CoreErrors } from 'dmg-core';
import { testUuid, useTempDir } from 'dmg-core/testing';
import { memoryIo } from './script-io.test-kit';
import { StudyPastRun } from './study-past';
import {
  ANNA_GOAL,
  ANNA_RECORD,
  BORIS_RECORD,
  on,
  PLAN,
  POLIS,
  PolisGoalsFake,
  SCHOOL,
  URL,
} from './study-past/study-past.test-kit';
import type {
  ReportingMarks,
  StudyPastFile,
  StudySchool,
} from './study-past/study-past.types';

// Разговор с оператором: что скрипт пишет, на чём встаёт и что говорит.
// Расчёт — у `StudyPast`, повторы — у `StudyPastWriter`.

const dir = useTempDir('study-past-');

/** Школа в памяти: версии и ссылки двух записей. */
class SchoolFake implements StudySchool {
  versionOf = new Map([
    [ANNA_RECORD, 5],
    [BORIS_RECORD, 2],
  ]);
  readonly linked = new Map<string, unknown>();
  planned: StudyPastPlan = PLAN;
  taken: ReadonlyMap<string, readonly string[]> = new Map();
  synced = { changed: 0, failed: 0 };
  syncs = 0;
  polisIds = async () => [POLIS];

  plan = async (_: string, taken: SchoolFake['taken']) => {
    this.taken = taken;
    return this.planned;
  };
  versions = async (): Promise<readonly StudyPastVersion[]> =>
    [...this.versionOf].map(([studentId, version]) => ({ studentId, version }));
  link: StudySchool['link'] = async ({ studentId, links, version }) => {
    if (this.linked.has(studentId)) return 'already';
    if (this.versionOf.get(studentId) !== version) return 'changed';
    this.linked.set(studentId, links);
    this.versionOf.set(studentId, version + 1);
    return 'written';
  };
  hasLinks: StudySchool['hasLinks'] = async ({ studentId }) =>
    this.linked.has(studentId);
  syncLessons = async () => {
    this.syncs += 1;
    return this.synced;
  };
}

/** Метки polis: потокам достаётся метка полиса школы. */
class MarksFake implements ReportingMarks {
  readonly own = new Map<string, string>();
  sets = 0;

  active = async (polisId: string) =>
    this.own.get(polisId) ?? this.own.get(SCHOOL);
  setAuto = async (polisId: string) => {
    this.sets += 1;
    this.own.set(polisId, 'auto');
  };
}

let polis: PolisGoalsFake;
let school: SchoolFake;
let marks: MarksFake;
beforeEach(() => {
  whileAsked = () => {};
  marks = new MarksFake();
  marks.own.set(SCHOOL, 'auto');
  polis = new PolisGoalsFake();
  school = new SchoolFake();
});

const file = () => dir().file('study.json');
/** Что случилось в школе, пока оператор думал над вопросом. */
let whileAsked: () => void = () => {};
const run = async (args: readonly string[], answers: string[] = []) => {
  const { io: memory, out, err, asked } = memoryIo(answers);
  const io = {
    ...memory,
    prompt: (question: string) => {
      whileAsked();
      return memory.prompt(question);
    },
  };
  const code = await StudyPastRun.run(args, dir().path, {
    io,
    schoolPolisId: SCHOOL,
    school: async () => school,
    goals: () => polis.call,
    marks: () => marks,
    wait: async () => {},
    now: () => on('2026-12-29'),
  });
  return { code, out: out.join('\n'), err: err.join('\n'), asked };
};
const step = (mode: string, extra: string[] = [], answers: string[] = []) =>
  run(
    [mode, '--polis', URL, '--school', SCHOOL, '--file', file(), ...extra],
    answers,
  );
const write = () => step('write', ['--write'], ['да']);
const link = () => step('check', ['--write'], ['да']);

describe('study-past — весь путь', () => {
  it('план → запись → проверка → ссылки → сверка', async () => {
    const plan = await step('plan');
    expect(plan.code).toBe(0);
    expect(plan.out).toContain('вызовов 7');
    expect(plan.out).toContain(
      'Ушли: сами 1, долго без занятий 54, решение ментора 11',
    );
    expect(plan.out).not.toContain('Анна');
    expect(statSync(file()).mode & 0o777).toBe(0o600);

    const before = await step('write');
    expect(before).toMatchObject({ code: 0, asked: [] });
    expect(before.out).toContain('осталось записать: 7');
    expect(polis.calls).toEqual([]);

    const done = await write();
    expect(done.code).toBe(0);
    expect(done.out).toContain('Записано: 7, уже было: 0');

    const check = await step('check');
    expect(check.code).toBe(0);
    expect(school.linked.size).toBe(0);

    expect((await link()).code).toBe(0);
    expect(school.linked.size).toBe(2);

    expect((await step('sync', ['--write'])).code).toBe(0);
  });

  it('каждый шаг можно повторить', async () => {
    await step('plan');
    await write();
    await link();
    const calls = polis.calls.length;

    expect((await write()).code).toBe(0);
    expect(polis.calls).toHaveLength(calls);
    expect((await link()).code).toBe(0);
    expect((await step('check')).code).toBe(0);
  });

  it('без «да» — ничего', async () => {
    await step('plan');
    expect((await step('write', ['--write'], ['нет'])).code).toBe(1);
    expect(polis.calls).toEqual([]);
    await write();
    expect((await step('check', ['--write'], [''])).code).toBe(1);
    expect(school.linked.size).toBe(0);
  });
});

describe('study-past — метка отчётности', () => {
  beforeEach(() => marks.own.clear());

  it('mark без --write показывает, где метки нет, и ничего не ставит', async () => {
    const res = await step('mark');
    expect(res.code).toBe(1);
    expect(res.err).toContain(SCHOOL);
    expect(res.err).toContain(POLIS);
    expect(marks.sets).toBe(0);
  });

  it('mark --write ставит на полис школы, действует и на потоки', async () => {
    const res = await step('mark', ['--write'], ['да']);
    expect(res.code).toBe(0);
    expect([...marks.own.keys()]).toEqual([SCHOOL]);
    expect(res.out).toContain(`${POLIS}: auto`);

    expect((await step('mark', ['--write'])).code).toBe(0);
    expect(marks.sets).toBe(1);
  });

  it('mark --write без «да» не ставит', async () => {
    expect((await step('mark', ['--write'], ['нет'])).code).toBe(1);
    expect(marks.sets).toBe(0);
  });

  it('у потока метки нет — write не пишет ничего', async () => {
    marks.own.set(testUuid('другой поток'), 'auto');
    await step('plan');
    for (const extra of [[], ['--write']]) {
      const res = await step('write', extra, ['да']);
      expect(res).toMatchObject({ code: 1, asked: [] });
      expect(res.err).toContain(POLIS);
    }
    expect(polis.calls).toEqual([]);
  });

  it('помечен сам поток или стоит sensitive — тоже закрыто', async () => {
    marks.own.set(POLIS, 'sensitive');
    await step('plan');
    expect((await write()).code).toBe(0);
  });
});

describe('study-past plan', () => {
  it('помеха — файла нет', async () => {
    school.planned = { ...PLAN, problems: [`${ANNA_RECORD}: беда`] };
    const plan = await step('plan');
    expect(plan.code).toBe(1);
    expect(plan.err).toContain('беда');
    expect(await Bun.file(file()).exists()).toBe(false);
  });

  it('файл уже есть — не перезаписывает', async () => {
    await step('plan');
    const before = await Bun.file(file()).text();
    school.planned = { ...PLAN, calls: [] };
    expect((await step('plan')).code).toBe(1);
    expect(await Bun.file(file()).text()).toBe(before);
  });

  it('занятые имена — только чужие: свои цели прошлой записи не в счёт', async () => {
    await step('plan');
    await write();
    const own = polis.goals.find((it) => it.projectId === ANNA_GOAL);
    if (!own) throw new Error('цели нет');
    polis.goals.push({ ...own, projectId: testUuid('чужая'), name: 'Лицо' });
    await Bun.file(file()).delete();

    await step('plan');
    expect(school.taken).toEqual(new Map([[POLIS, ['Лицо']]]));
  });
});

describe('study-past — остановки', () => {
  it('внутренняя ошибка polis — повторять нельзя, пока не проверена история', async () => {
    await step('plan');
    polis.troubles = { 2: CoreErrors.SERVER_INTERNAL.make() };

    const res = await write();
    expect(res.code).toBe(1);
    expect(res.err).toContain('вызов 2 из 7');
    expect(res.err).toContain('SERVER_INTERNAL');
    expect(res.err).toContain(
      'Повторять write нельзя, пока не проверена история polis: history_ok',
    );
    expect(res.err).not.toContain('повтори write тем же файлом');
  });

  it.each(['write', 'check'])('%s: школа ушла вперёд — стоп', async (mode) => {
    await step('plan');
    if (mode === 'check') await write();
    school.versionOf.set(BORIS_RECORD, 3);
    const calls = polis.calls.length;

    const res = await step(mode, ['--write'], ['да']);
    expect(res.code).toBe(1);
    expect(res.err).toContain(BORIS_RECORD);
    expect(polis.calls).toHaveLength(calls);
    expect(school.linked.size).toBe(0);
  });

  it.each(['write', 'check'])(
    '%s: школа изменилась, пока думали над «да», — стоп',
    async (mode) => {
      await step('plan');
      if (mode === 'check') await write();
      const calls = polis.calls.length;
      whileAsked = () => school.versionOf.set(BORIS_RECORD, 3);

      const res = await step(mode, ['--write'], ['да']);
      expect(res.code).toBe(1);
      expect(res.asked).toHaveLength(1);
      expect(res.err).toContain(BORIS_RECORD);
      expect(polis.calls).toHaveLength(calls);
      expect(school.linked.size).toBe(0);
    },
  );

  describe('файл вызовов поправили после plan', () => {
    const edited = async (change: (file: StudyPastFile) => object) => {
      await step('plan');
      await write();
      const path = file();
      const content = await Bun.file(path).json();
      await Bun.write(path, JSON.stringify({ ...content, ...change(content) }));
    };
    const ANNA_ID = { studentId: ANNA_RECORD };
    const BORIS_ID = { studentId: BORIS_RECORD };

    it.each<[string, (file: StudyPastFile) => object]>([
      ['ссылок меньше', ({ links }) => ({ links: links.slice(0, 1) })],
      [
        'studentId переставлены: ссылки легли бы чужим',
        ({ links: [anna, boris] }) => ({
          links: [
            { ...anna, ...BORIS_ID },
            { ...boris, ...ANNA_ID },
          ],
        }),
      ],
      ['вызовов меньше', ({ calls }) => ({ calls: calls.slice(1) })],
      ['суммы нет', () => ({ sum: undefined })],
    ])('%s — стоп на каждом шаге', async (_, change) => {
      await edited(change);
      const before = polis.calls.length;
      for (const mode of ['write', 'check', 'sync']) {
        const res = await step(mode, ['--write'], ['да']);
        expect(res).toMatchObject({ code: 1, asked: [] });
        expect(res.err).toContain('контрольная сумма');
      }
      expect(polis.calls).toHaveLength(before);
      expect(school.linked.size).toBe(0);
      expect(school.syncs).toBe(0);
    });
  });

  it.each(['mark', 'plan', 'write', 'check', 'sync'])(
    '%s: чужой полис вместо полиса школы — стоп',
    async (mode) => {
      const other = testUuid('чужой полис');
      const args = [mode, '--polis', URL, '--school', other, '--file', file()];
      const res = await run(mode === 'plan' ? args : [...args, '--write'], [
        'да',
      ]);
      expect(res).toMatchObject({ code: 1, asked: [] });
      expect(res.err).toContain(`полис школы — ${SCHOOL}`);
      expect(marks.sets).toBe(0);
      expect(await Bun.file(file()).exists()).toBe(false);
    },
  );

  it('новая запись, которой в файле нет, — стоп', async () => {
    await step('plan');
    school.versionOf.set(testUuid('новая'), 0);
    expect((await write()).code).toBe(1);
    expect(polis.calls).toEqual([]);
  });

  it('файл другого polis — стоп', async () => {
    await step('plan');
    const args = ['write', '--polis', 'http://иной', '--school', SCHOOL];
    const res = await run([...args, '--file', file(), '--write'], ['да']);
    expect(res.code).toBe(1);
    expect(polis.calls).toEqual([]);
  });

  it('отказ polis — номер вызова и код; повтор доводит', async () => {
    await step('plan');
    polis.troubles = { 3: ProjectErrors.CLOSED.make({ state: 'stopped' }) };
    const res = await write();
    expect(res.code).toBe(1);
    expect(res.err).toContain('вызов 3 из 7');
    expect(res.err).toContain('PROJECT_CLOSED');
    expect((await step('check')).code).toBe(1);

    polis.troubles = {};
    expect((await write()).code).toBe(0);
    expect((await step('check')).code).toBe(0);
  });

  it('polis замолчал — велит не перезапускать и смотреть снимок', async () => {
    await step('plan');
    polis.troubles = { 2: 'silent', 3: 'silent', 4: 'silent' };
    const res = await write();
    expect(res.code).toBe(1);
    expect(res.err).toContain('исход неизвестен');
    expect(res.err).toContain('снимок');
  });

  it('в polis уже есть не то — запись не начинает, ссылок не пишет', async () => {
    await step('plan');
    await write();
    const own = polis.goals.find((it) => it.projectId === ANNA_GOAL);
    Object.assign(own ?? {}, { day: '2026-06-02' });
    const calls = polis.calls.length;

    const again = await write();
    expect(again.code).toBe(1);
    expect(again.err).toContain(`цель ${ANNA_GOAL}: день`);
    expect(polis.calls).toHaveLength(calls);
    expect((await link()).code).toBe(1);
    expect(school.linked.size).toBe(0);
  });

  it('сверка без ссылок завела бы вторые цели — не начинает', async () => {
    await step('plan');
    await write();
    expect((await step('sync', ['--write'])).code).toBe(1);
    expect(school.syncs).toBe(0);
  });

  it('сверка что-то меняет — перенос не сошёлся', async () => {
    await step('plan');
    await write();
    await link();
    school.synced = { changed: 1, failed: 0 };
    expect((await step('sync', ['--write'])).code).toBe(1);
  });
});

describe('study-past — вызов', () => {
  const base = ['--polis', URL, '--school', SCHOOL];
  const full = [...base, '--file', '/нет/такого'];
  it.each([
    { title: 'пусто', args: [] },
    { title: 'без шага', args: full },
    { title: 'без файла', args: ['write', ...base] },
    { title: 'без адреса', args: ['plan', ...full.slice(2)] },
    { title: 'полис не uuid', args: ['plan', ...full, '--school', 'u7'] },
    { title: 'план с записью', args: ['plan', ...full, '--write'] },
    { title: 'сверка без записи', args: ['sync', ...full] },
    { title: 'незнакомый флаг', args: ['plan', ...full, '--left', 'x'] },
    { title: 'запись дважды', args: ['write', '--write', ...full, '--write'] },
    { title: 'дважды одно', args: ['plan', ...full, '--file', 'x'] },
  ])('$title — подсказка', async ({ args }) => {
    const res = await run(args);
    expect(res.code).toBe(1);
    expect(res.err).toContain('study-past.ts plan');
  });

  it('--write сразу после шага — то же, что в конце', async () => {
    const res = await run(['write', '--write', ...full]);
    expect(res.err).toContain('/нет/такого');
  });

  it('файла нет — отказ словами', async () => {
    const res = await run(['write', ...full]);
    expect(res.code).toBe(1);
    expect(res.err).toContain('/нет/такого');
  });
});
