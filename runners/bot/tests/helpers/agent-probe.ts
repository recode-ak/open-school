import { spyOn } from 'bun:test';
import {
  OpenSchoolApp,
  polisSource,
  TEST_SCHOOL,
  usersSource,
} from '@o-scl/assembly';
import {
  type AnyModuleDef,
  type Caller,
  type Command,
  SystemCaller,
  UserCaller,
} from 'dmg-core';
import { AgentModuleDef, AskUcDef } from 'dmg-core/agent';
import { InProcEventBus, Trace } from 'dmg-core/app';
import { expectOk, SettlingBus, testTrace } from 'dmg-core/testing';
import { deterministicUuid, type WorldDefinition } from '../worlds';
import type { AgentRead, AgentSeen } from './agent-probe.types';
import {
  cleanupFixtures,
  type FixturePaths,
  loadFixtures,
} from './fixture-loader';
import { worldAnchor } from './test-app';
import { WorldLogger } from './world-logger';

/** Вызовов в одном ответе модели: больше боевая модель тоже не шлёт. */
const CALLS = 16;

type ToolMessage = { role: string; tool_call_id: string; content: string };

/**
 * Что видит модель: боевая сборка с боевым `DeepSeekModel` над миром, вместо
 * сети — ответ «позови эти чтения». Смотреть надо на тело запроса: всё, что в
 * нём, уходит поставщику.
 */
export class AgentProbe {
  /** Тела всех запросов к модели. */
  readonly bodies: string[] = [];
  private queue: AgentRead[][] = [];
  private readonly network: { mockRestore(): void };

  private constructor(
    private readonly app: OpenSchoolApp,
    private readonly bus: SettlingBus,
    private readonly fixtures: FixturePaths,
    private readonly world: WorldDefinition,
  ) {
    this.network = spyOn(globalThis, 'fetch').mockImplementation((async (
      _url: string,
      init: RequestInit,
    ) => {
      this.bodies.push(String(init.body));
      return Response.json({ choices: [this.reply()] });
    }) as unknown as typeof fetch);
  }

  static async create(tag: string, world: WorldDefinition) {
    const fixtures = await loadFixtures(tag, world);
    const { dbDir } = fixtures;
    const logger = new WorldLogger();
    const bus = new SettlingBus(new InProcEventBus(logger));
    const at = worldAnchor(world).getTime();
    const ids = (keys: readonly string[] = []) =>
      keys.map((key) => AgentProbe.idOf(world, key));
    const app = new OpenSchoolApp(
      {
        mode: 'test',
        dbDir,
        users: usersSource(dbDir, undefined),
        openPolis: polisSource(undefined),
        communityGroup: TEST_SCHOOL.communityGroup,
        studentGroup: TEST_SCHOOL.studentGroup,
        agent: { apiKey: 'sk-test' },
      },
      {
        logger,
        eventBus: bus,
        clock: () => at,
        school: {
          mentors: ids(world.mentors),
          organizers: ids(world.organizers),
        },
      },
    );
    return new AgentProbe(app, bus, fixtures, world);
  }

  /** Человек мира спрашивает, модель зовёт `reads`; ответы — как их видит модель. */
  async ask(person: string, reads: readonly AgentRead[]): Promise<AgentSeen[]> {
    const caller = await this.caller(person);
    this.queue = [];
    for (let i = 0; i < reads.length; i += CALLS) {
      this.queue.push(reads.slice(i, i + CALLS));
    }
    expectOk(
      await this.app.apiApp.dispatch(
        AgentModuleDef,
        AskUcDef.command({ text: 'Расскажи', fresh: true }),
        caller,
        testTrace(),
      ),
    );
    const { messages } = JSON.parse(this.bodies.at(-1) ?? '{}');
    return (messages as ToolMessage[])
      .filter(({ role }) => role === 'tool')
      .map(({ content }, i) => ({
        read: reads[i] as AgentRead,
        text: content,
      }));
  }

  /** Разовый прогон задания: данные, которые заводит расписание. */
  async runJob<M extends AnyModuleDef>(module: M, job: M['jobs'][number]) {
    expectOk(await this.app.apiApp.runJob(module, job, Trace.forJob(job)));
    await this.bus.delivered();
  }

  /** Операция мимо модели: данные, которых в файлах мира нет. `by` нет — от приложения. */
  async run<M extends AnyModuleDef, D extends M['useCases'][number]>(
    module: M,
    command: Command<D>,
    by?: string,
  ) {
    const caller =
      by === undefined
        ? new SystemCaller({ kind: 'useCase', module: 'test', name: 'test' })
        : await this.caller(by);
    return expectOk(
      await this.app.apiApp.dispatch(module, command, caller, testTrace()),
    );
  }

  async dispose(): Promise<void> {
    this.network.mockRestore();
    await this.bus.delivered();
    await this.app.settled();
    await cleanupFixtures(this.fixtures);
  }

  /** Очередь кончилась — модель отвечает словами. */
  private reply() {
    const reads = this.queue.shift();
    if (reads === undefined) {
      return { finish_reason: 'stop', message: { content: 'Готово.' } };
    }
    return {
      finish_reason: 'tool_calls',
      message: {
        content: '',
        tool_calls: reads.map(({ tool, input }, i) => ({
          id: `${this.queue.length}-${i}`,
          type: 'function',
          function: { name: tool, arguments: JSON.stringify(input) },
        })),
      },
    };
  }

  private async caller(person: string): Promise<Caller> {
    const caller = expectOk(
      await this.app.callers.resolve(
        AgentProbe.idOf(this.world, person),
        testTrace(),
      ),
    );
    if (!(caller instanceof UserCaller)) throw new Error(`Нет «${person}»`);
    return caller;
  }

  private static idOf(world: WorldDefinition, key: string): string {
    const person = world.persons?.find((one) => one.key === key);
    return person?.uuid ?? deterministicUuid(`person:${key}`);
  }
}
