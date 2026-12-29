import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { DataDirGuard, TASK_SYNCS, usersSource } from '@o-scl/assembly';
import { GroupParticipantId } from '@o-scl/be-stream';
import {
  type AppTaskSync,
  ListAppTasksUcDef,
  OpenAppTaskUcDef,
  SCHOOL_APP,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import { STREAM_TASK_KINDS, STUDY_LESSON } from '@o-scl/domain/stream/contract';
import { expectOk, testUuid, useTempDir } from 'dmg-core/testing';
import { company } from 'open-polis/connect';
import {
  type PolisCall,
  PolisService,
} from '../runners/assembly/tests/polis-service';
import { NUR_UUID, ScriptApp } from './_app';
import { memoryIo } from './script-io.test-kit';
import { TasksMoveRun } from './tasks-move';
import { MOVED_KINDS } from './tasks-move/kinds.const';
import { oldTask } from './tasks-move/tasks-move.test-kit';
import type { OldTask, TasksMovePorts } from './tasks-move/tasks-move.types';

// Перенос целиком: списки считают настоящие сверки школы над каталогом, polis —
// настоящий, за HTTP. Разбор вызова, план и сличение — в `./tasks-move/`.

const KIND = STREAM_TASK_KINDS.groupJoinRequest;
const SCHOOL = testUuid('polis:школа');
const APPLICANT = testUuid('person:заявитель');
const LATER = testUuid('person:позже');
const HOUR = 60 * 60_000;
const ASKED_AT = Date.now() - 5 * HOUR;
const REMINDED_AT = Date.now() - 2 * HOUR;
/** Ключ дела — запись заявителя. */
const KEY = GroupParticipantId.of('u7-school', APPLICANT);

const dir = useTempDir('tasks-move-');
let polis: PolisService;
/** Заглянуть в сверку до отправки в polis. */
let spy: ((input: AppTaskSync & { quiet?: true }) => void) | undefined;

const put = (file: string, rows: unknown) =>
  Bun.write(dir().file(file), JSON.stringify(rows));
const read = (file: string) => Bun.file(dir().file(file)).json();
const has = (file: string) => Bun.file(dir().file(file)).exists();

const request = (personId: string) => ({
  uuid: GroupParticipantId.of('u7-school', personId),
  userId: personId,
  createdAt: ASKED_AT,
  updatedAt: ASKED_AT,
  version: 0,
  request: { status: 'pending', requestedAt: ASKED_AT },
});
const askJoin = (...people: string[]) =>
  put('streams/group-participants.json', people.map(request));

const OLD = oldTask(KIND, KEY, {
  createdAt: ASKED_AT,
  refs: { userId: APPLICANT },
  executorId: NUR_UUID,
  remindedAt: REMINDED_AT,
});
const GONE = oldTask(KIND, 'ушло', { executorId: NUR_UUID });

beforeEach(async () => {
  spy = undefined;
  const user = { uuid: NUR_UUID, name: 'Нур', telegramId: 1, createdAt: 1 };
  const roles = ['MODERATOR'];
  await put('users/users.json', [user]);
  await put('members/members.json', [{ uuid: NUR_UUID, roles, createdAt: 1 }]);
  await askJoin(APPLICANT);
  await put('task/tasks.json', [OLD, GONE]);
  polis = new PolisService(
    [
      company({
        polisId: SCHOOL,
        name: 'U7 School',
        ownerApp: SCHOOL_APP,
        leader: { personId: NUR_UUID, name: 'Нур' },
        members: [
          { personId: APPLICANT, name: 'Заявитель', voice: false },
          { personId: LATER, name: 'Позже', voice: false },
        ],
      }),
    ],
    Date.now,
  );
});
afterEach(() => polis.stop());

const run = async (
  mode: string,
  options: { write?: boolean; answer?: string; school?: string } = {},
) => {
  const { write = false, answer = 'да', school = SCHOOL } = options;
  const { io, out, err, asked } = memoryIo([answer]);
  const args = [mode, '--polis', polis.source.url, '--school', school];
  const isFiled = mode !== 'back' && mode !== 'count';
  if (isFiled) args.push('--file', dir().file('plan.json'));
  if (write) args.push('--write');
  const live = TasksMoveRun.terminalPorts();
  const tasks: TasksMovePorts['tasks'] = (url) => (uc, input) => {
    if (uc.name === SyncAppTasksUcDef.name) spy?.(input as never);
    return live.tasks(url)(uc, input);
  };
  const ports = { ...live, io, tasks, schoolPolisId: SCHOOL };
  const code = await TasksMoveRun.run(args, dir().path, ports);
  return { code, out: out.join('\n'), err: err.join('\n'), asked };
};
const write = () => run('write', { write: true });
const check = () => run('check', { write: true });
const move = async () => {
  for (const mode of ['plan', 'write', 'check']) {
    const done = await run(mode, { write: mode !== 'plan' });
    expect(done).toMatchObject({ code: 0, err: '' });
  }
};

/** Открытые дела школы в polis: ключ и с какого мига ждут. */
const inPolis = async () => {
  const call = TasksMoveRun.terminalPorts().tasks(polis.source.url);
  const res = expectOk(await call(ListAppTasksUcDef, { app: SCHOOL_APP }));
  return res.map(({ taskId, app }) => ({
    ...{ taskId, key: app?.key, since: app?.since },
  }));
};
const isReady = async () => {
  const people = usersSource(dir().path, undefined);
  await new DataDirGuard(dir().path, 'production', people).ensureReady();
};
const isSync = ({ uc }: PolisCall) => uc === SyncAppTasksUcDef.name;

describe('tasks-move', () => {
  it('счёт: открытые задачи по видам с уроками — до переноса и после, без записи', async () => {
    const lesson = {
      ...{ kind: STUDY_LESSON, key: 'урок', text: 'Урок', since: ASKED_AT },
      ...{ polisId: SCHOOL, personIds: [APPLICANT], refs: {} },
    };
    const none = await run('count');
    expect(none).toMatchObject({ code: 0, err: '', asked: [] });
    expect(none.out).toContain(`  ${STUDY_LESSON}: 0`);
    const call = TasksMoveRun.terminalPorts().tasks(polis.source.url);
    expectOk(await call(OpenAppTaskUcDef, lesson));

    const before = await run('count');
    expect(before.out).toEndWith(`: 1\n  ${STUDY_LESSON}: 1`);
    await move();
    const kept = await inPolis();
    const after = await run('count');

    expect(after).toMatchObject({ code: 0, err: '', asked: [] });
    expect(after.out).toEndWith(`: 2\n  ${KIND}: 1\n  ${STUDY_LESSON}: 1`);
    expect(await inPolis()).toEqual(kept);
  });

  it('план: списки — в файл, polis и записи школы прежние', async () => {
    const planned = await run('plan');

    expect(planned).toMatchObject({ code: 0, err: '', asked: [] });
    expect(planned.out).toContain(`${KIND}: задач 1`);
    expect(planned.out).toContain('те же: 1; ждут с другого мига: 0');
    expect(planned.out).toContain(`больше не ждут: 1 (${KIND} 1)`);
    expect(planned.out).not.toContain('Заявитель');
    const { lists } = await read('plan.json');
    expect(lists).toHaveLength(MOVED_KINDS.length);
    expect(await inPolis()).toEqual([]);
    expect(await read('task/tasks.json')).toEqual([OLD, GONE]);
    expect(await has('task/marks.json')).toBeFalse();
    expect((await run('plan')).err).toContain('Файл уже есть');
  });

  describe('бот остановлен посреди действия', () => {
    const STUDENT = testUuid('student:начато');
    const begun = { action: 'drop', at: ASKED_AT, calledAt: ASKED_AT };
    const FILE = 'streams/student-records.json';
    const begin = () =>
      put(FILE, [{ uuid: STUDENT, streamId: testUuid('поток'), begun }]);

    it('плана нет: названы запись и что делать', async () => {
      await begin();

      const planned = await run('plan');

      expect(planned.code).toBe(1);
      expect(planned.err).toContain(`запись ${STUDENT} потока`);
      expect(planned.err).toContain('Запусти бота прежней версии');
      expect(await has('plan.json')).toBeFalse();
      await put(FILE, []);
      expect(await run('plan')).toMatchObject({ code: 0, err: '' });
    });

    it('началось после плана — отметки о переносе нет', async () => {
      await run('plan');
      await write();
      await begin();

      const checked = await check();

      expect(checked.code).toBe(1);
      expect(checked.err).toContain(`запись ${STUDENT} потока`);
      expect(checked.err).toContain('back --write');
      expect(checked.asked).toEqual([]);
      expect(await has('task/marks.json')).toBeFalse();
      expect(await has('task/moved-to-polis.json')).toBeFalse();
    });
  });

  it('первая сверка что-то изменит — отметки нет, задачи названы', async () => {
    await run('plan');
    await write();
    await askJoin(APPLICANT, LATER);

    const checked = await check();

    expect(checked).toMatchObject({ code: 1, asked: [] });
    const later = GroupParticipantId.of('u7-school', LATER);
    expect(checked.err).toContain('Первая сверка бота изменит задач (1)');
    expect(checked.err).toContain(`${KIND} ${later}: в polis нет`);
    expect(checked.err).toContain('back --write');
    expect(await has('task/marks.json')).toBeFalse();
    expect(await has('task/moved-to-polis.json')).toBeFalse();
  });

  it('polis молчит — плана нет', async () => {
    polis.fail(() => true);

    const planned = await run('plan');

    expect(planned.code).toBe(1);
    expect(planned.err).toContain('syncOrganizerTasks: отказов 2');
    expect(await has('plan.json')).toBeFalse();
  });

  it('перенос: дело в polis, «уже напоминали» — в отметке, бот запустится', async () => {
    await expect(isReady()).rejects.toThrow('перенос задач не закончен');

    await move();

    const [task, ...others] = await inPolis();
    expect(others).toEqual([]);
    expect(task).toMatchObject({ key: KEY, since: ASKED_AT });
    const marks: { taskId: string; remindedAt?: number }[] =
      await read('task/marks.json');
    expect(marks).toMatchObject([
      { taskId: task?.taskId, personId: NUR_UUID, remindedAt: REMINDED_AT },
    ]);
    expect(await read('task/moved-to-polis.json')).toMatchObject({
      ...{ polisUrl: polis.source.url, schoolPolisId: SCHOOL, tasks: 1 },
    });
    await expect(isReady()).resolves.toBeUndefined();
    expect((await write()).err).toContain('уже перенесены');
  });

  it('все сверки — тихие: «Новая задача» о старых делах не уйдёт', async () => {
    const said: unknown[] = [];
    spy = (input) => said.push(input.quiet);

    await move();

    expect(said).toEqual(MOVED_KINDS.map(() => true));
  });

  it('повтор записи: расхождений нет — не спрашивает и не пишет', async () => {
    await run('plan');
    await write();
    polis.restore();

    const again = await write();

    expect(again).toMatchObject({ code: 0, asked: [] });
    expect(again.out).toContain('расхождений с файлом: 0');
    expect(polis.calls).toBe(1);
  });

  it('без --write и без «да» ничего не записано', async () => {
    await run('plan');

    expect((await run('write')).asked).toEqual([]);
    expect((await run('write', { write: true, answer: 'yes' })).code).toBe(1);
    expect(await inPolis()).toEqual([]);

    await write();
    expect((await run('check')).code).toBe(0);
    expect((await run('check', { write: true, answer: '' })).code).toBe(1);
    expect(await has('task/marks.json')).toBeFalse();
    expect(await has('task/moved-to-polis.json')).toBeFalse();
  });

  it('ответ потерян — стоп на этом вызове; повтор тем же файлом доводит', async () => {
    await run('plan');
    polis.lose(isSync);

    const lost = await write();

    expect(lost.code).toBe(1);
    expect(lost.err).toContain('записано ли — неизвестно');
    // Сколько есть — и одна сверка
    expect(polis.calls).toBe(2);
    polis.restore();
    expect((await write()).code).toBe(0);
    expect(await inPolis()).toHaveLength(1);
    expect((await check()).code).toBe(0);
  });

  it('polis отказал или не взял дело — стоп с кодом', async () => {
    await run('plan');
    polis.refuse(isSync, 'x/NEW_REFUSAL');

    const refused = await write();

    expect(refused.code).toBe(1);
    polis.restore();
    // Полиса больше нет в своём приложении — строку polis не возьмёт
    spy = (input) => {
      for (const it of input.items) it.polisId = testUuid('polis:чужой');
    };
    const untaken = await write();
    expect(untaken.code).toBe(1);
    expect(untaken.err).toContain(`${KIND}: polis не взял (1)`);
  });

  it('бот поработал после плана — запись и проверка отказывают', async () => {
    await run('plan');
    await put('task/tasks.json', [OLD]);

    expect((await write()).err).toContain('изменился после plan');
    expect((await check()).err).toContain('изменился после plan');
    expect(await inPolis()).toEqual([]);
  });

  it('чужой полис школы и чужой адрес polis — отказ до записи', async () => {
    const school = testUuid('polis:чужая школа');
    expect((await run('plan', { school })).err).toContain('Не тот --school');
    await run('plan');
    const own = polis;
    polis = new PolisService([], Date.now);
    const other = await write();
    await polis.stop();
    polis = own;

    expect(other.code).toBe(1);
    expect(other.err).toContain(`файл посчитан для ${own.source.url}`);
  });

  it('polis не совпал с файлом — отметки о переносе нет', async () => {
    await run('plan');

    const checked = await check();

    expect(checked.code).toBe(1);
    expect(checked.err).toContain(`${KIND} ${KEY}: в polis нет`);
    expect(await has('task/moved-to-polis.json')).toBeFalse();
  });

  describe('откат', () => {
    /** После переноса бот поработал: первая заявка решена, пришла другая. */
    const work = async () => {
      await move();
      await askJoin(LATER);
      const app = await ScriptApp.create({
        dbDir: dir().path,
        openPolis: polis.source,
        schoolPolisId: SCHOOL,
      });
      const [first] = TASK_SYNCS.filter(([, job]) =>
        job.name.startsWith('syncOrganizer'),
      );
      if (first === undefined) throw new Error('сверки нет');
      expectOk(await app.runJob(...first));
    };
    const back = () => run('back', { write: true });

    it('прежний файл — как в polis, дела закрыты, отметка снята', async () => {
      await work();
      expect((await run('back')).out).toContain('открыто задач школы: 1');
      expect(await has('task/moved-to-polis.json')).toBeTrue();

      const done = await back();

      expect(done).toMatchObject({ code: 0, err: '' });
      const rows: OldTask[] = await read('task/tasks.json');
      const open = rows.filter(({ status }) => status === 'open');
      const later = GroupParticipantId.of('u7-school', LATER);
      expect(open).toMatchObject([
        { key: later, createdAt: ASKED_AT, executorId: NUR_UUID },
      ]);
      expect(rows).toHaveLength(3);
      expect(await inPolis()).toEqual([]);
      expect(await has('task/moved-to-polis.json')).toBeFalse();
    });

    it('оборвался на polis — повтор закрывает дела, а файл не трогает', async () => {
      await work();
      polis.fail(isSync);
      expect((await back()).code).toBe(1);
      const rows = await read('task/tasks.json');
      polis.restore();

      expect((await back()).code).toBe(0);

      expect(await read('task/tasks.json')).toEqual(rows);
      expect(await inPolis()).toEqual([]);
    });

    it('перенос не закончен — дела закрыты, прежний файл прежний', async () => {
      await run('plan');
      await write();

      expect((await back()).code).toBe(0);

      expect(await inPolis()).toEqual([]);
      expect(await read('task/tasks.json')).toEqual([OLD, GONE]);
    });

    it('и снова вперёд: напоминание не теряется', async () => {
      await move();
      await back();
      await Bun.file(dir().file('plan.json')).delete();

      await move();

      const [task] = await inPolis();
      const marks: { taskId: string; remindedAt?: number }[] =
        await read('task/marks.json');
      const mark = marks.find(({ taskId }) => taskId === task?.taskId);
      expect(mark?.remindedAt).toBe(REMINDED_AT);
    });
  });
});
