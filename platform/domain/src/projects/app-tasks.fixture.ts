import { CoreErrors, type DomainError, err, ok } from 'dmg-core';
import { StubFacade, testUuid } from 'dmg-core/testing';
import {
  CloseAppTaskUcDef,
  GetTaskUcDef,
  ListAppTasksUcDef,
  ListPersonTasksUcDef,
  ListTasksUcDef,
  OpenAppTaskUcDef,
  ProjectsModuleDef,
  SyncAppTasksUcDef,
  TaskErrors,
} from 'open-polis/projects';
import type { AppTaskCall, FakeAppTask } from './app-tasks.fixture.types';
import { SCHOOL_APP as APP } from './school-app.const';

const POLIS = { polisId: testUuid(900), name: 'U7 School' };

/**
 * Дела школы в polis для тестов операций: открыть, закрыть, сверить, прочитать.
 * Держит то же, что обещает polis: у открытой `since` прежний, закрытую заново
 * не открыть — будет новая. Настоящий polis — в тестах сборки.
 */
export class AppTasksFake {
  readonly tasks: FakeAppTask[] = [];
  /** Что школа меняла в polis, по порядку; чтения не в счёт. */
  readonly written: AppTaskCall[] = [];

  private refusal: { error: DomainError; kind?: string } | undefined;

  readonly facade = new StubFacade(ProjectsModuleDef)
    .answer(OpenAppTaskUcDef, (input) =>
      this.write('openAppTask', input, () => this.open(input)),
    )
    .answer(CloseAppTaskUcDef, (input) =>
      this.write('closeAppTask', input, () => this.close(input)),
    )
    .answer(SyncAppTasksUcDef, (input) =>
      this.write('syncAppTasks', input, () => {
        const mine = this.opened().filter((t) => t.kind === input.kind);
        const gone = mine.filter(
          (t) => !input.items.some(({ key }) => key === t.key),
        );
        for (const { kind, key } of gone) {
          this.close({ kind, key, outcome: 'cancelled' });
        }
        const before = this.tasks.length;
        for (const item of input.items) {
          this.open({ kind: input.kind, ...item });
        }
        return {
          opened: this.tasks.length - before,
          closed: gone.length,
          refused: [],
        };
      }),
    )
    .answer(ListAppTasksUcDef, ({ app, kind }) =>
      this.reply(() =>
        this.opened()
          .filter((t) => app === APP && (!kind || t.kind === kind))
          .map((t) => this.detail(t)),
      ),
    )
    .answer(ListTasksUcDef, ({ polisId }) =>
      this.reply(() =>
        this.tasks
          .filter((t) => t.polisId === polisId)
          .map((t) => this.detail(t)),
      ),
    )
    .answer(ListPersonTasksUcDef, ({ personId, app }) =>
      this.reply(() =>
        this.opened()
          .filter(
            (t) => (!app || app === APP) && t.personIds.includes(personId),
          )
          .map((t) => {
            const { people: _, vacant: __, ...summary } = this.detail(t);
            return summary;
          }),
      ),
    )
    .answer(GetTaskUcDef, ({ taskId }) => {
      const task = this.tasks.find((t) => t.taskId === taskId);
      if (!task && !this.refused()) {
        return err(TaskErrors.NOT_FOUND.make({ taskId })) as never;
      }
      return this.reply(() => this.detail(task as FakeAppTask));
    });

  /** Дела, которые уже лежат в polis; `taskId` — по порядку. */
  seed(
    ...tasks: (Partial<FakeAppTask> &
      Pick<FakeAppTask, 'kind' | 'key' | 'personIds'>)[]
  ): this {
    for (const task of tasks) this.add(task);
    return this;
  }

  /** Открытые сейчас. */
  opened(): FakeAppTask[] {
    return this.tasks.filter((t) => t.closed === undefined);
  }

  /** polis молчит: ни записать, ни прочитать. */
  silence(): this {
    return this.refuse(
      CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'open-polis' }),
    );
  }

  /** Отказывает одной ошибкой во всём; с `kind` — только в записи этого вида. */
  refuse(error: DomainError, kind?: string): this {
    this.refusal = { error, ...(kind !== undefined && { kind }) };
    return this;
  }

  /** Снова отвечает. */
  recover(): this {
    this.refusal = undefined;
    return this;
  }

  private open({
    quiet: _,
    ...said
  }: Parameters<AppTasksFake['add']>[0] & { quiet?: boolean }) {
    const known = this.opened().find(
      (t) => t.kind === said.kind && t.key === said.key,
    );
    if (known) {
      const openedFor = said.personIds.filter(
        (id) => !known.personIds.includes(id),
      );
      Object.assign(known, { ...said, since: known.since });
      return { taskId: known.taskId, openedFor };
    }
    return {
      taskId: this.add(said).taskId,
      openedFor: [...said.personIds],
    };
  }

  private close(input: { kind: string; key: string; outcome: string }) {
    const known = this.opened().find(
      (t) => t.kind === input.kind && t.key === input.key,
    );
    if (known) known.closed = { outcome: input.outcome };
    return { closed: known !== undefined };
  }

  private add(
    task: Partial<FakeAppTask> &
      Pick<FakeAppTask, 'kind' | 'key' | 'personIds'>,
  ): FakeAppTask {
    const added: FakeAppTask = {
      taskId: testUuid(701 + this.tasks.length),
      polisId: POLIS.polisId,
      text: 'Дело',
      refs: {},
      since: 0,
      ...task,
    };
    this.tasks.push(added);
    return added;
  }

  private write(
    name: string,
    input: { kind: string },
    apply: () => unknown,
  ): never {
    const refused = this.refused(input.kind);
    if (!refused) this.written.push([name, input]);
    return this.reply(apply, refused);
  }

  /** Чем откажет: чтению — без вида. */
  private refused(kind?: string): DomainError | undefined {
    const { refusal } = this;
    const isHit = refusal?.kind === undefined || refusal.kind === kind;
    return isHit ? refusal?.error : undefined;
  }

  // Операциям школы нужна не вся карточка polis, поэтому ответ собран по делу
  private reply(value: () => unknown, refused = this.refused()): never {
    return (refused ? err(refused) : ok(value())) as never;
  }

  private detail(task: FakeAppTask) {
    const { taskId, kind, key, refs, since, expiresAt, text, closed } = task;
    return {
      taskId,
      polis: { ...POLIS, polisId: task.polisId },
      text,
      since,
      state: closed ? 'closed' : 'open',
      vacant: false,
      app: {
        ...{ name: APP, kind, key, refs, since },
        ...(expiresAt !== undefined && { expiresAt }),
      },
      people: task.personIds.map((personId) => ({
        person: { personId },
        left: false,
      })),
      ...(closed && { closed: { at: since, ...closed } }),
    };
  }
}
