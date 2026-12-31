import { existsSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import {
  OpenSchoolApp,
  polisSource,
  TEST_SCHOOL,
  usersSource,
} from '@o-scl/assembly';
import { AgentModuleDef, AskUcDef, GetAnswerUcDef } from 'dmg-core/agent';
import type { AgentModel, AgentReply, AgentRequest } from 'dmg-core/agent/app';
import { expectOk, testTrace } from 'dmg-core/testing';
import { ReviewRounds } from '../tests/helpers/review-rounds';
import { WorldLogger } from '../tests/helpers/world-logger';
import {
  AGENT_PROBE_WORLD,
  deterministicUuid,
  materializeWorld,
} from '../tests/worlds';
import type {
  ProbeAnswer,
  ProbeCall,
  ProbeQuestion,
  ProbeRunSpec,
} from './live-probe.types';

const FIXTURES = resolve(import.meta.dir, '../../../data/fixtures');

/** Модель, которая помнит последнее обращение: в нём весь ход вопроса. */
class SeenModel implements AgentModel {
  request: AgentRequest | undefined;
  last: AgentReply | undefined;

  constructor(private readonly model: AgentModel) {}

  async reply(request: AgentRequest, signal: AbortSignal): Promise<AgentReply> {
    this.request = request;
    this.last = undefined;
    this.last = await this.model.reply(request, signal);
    return this.last;
  }

  /** Новый вопрос: модель о нём ещё не спрашивали. */
  forget(): void {
    this.request = undefined;
    this.last = undefined;
  }

  /** Вызовы вопроса и ответы на них. */
  calls(): ProbeCall[] {
    const messages = this.request?.messages ?? [];
    const asked = messages.slice(
      messages.findLastIndex(({ role }) => role === 'user') + 1,
    );
    const results = new Map(
      asked
        .flatMap((message) => ('results' in message ? message.results : []))
        .map((result) => [result.id, result]),
    );
    return asked
      .flatMap((message) => ('calls' in message ? message.calls : []))
      .map(({ id, tool, input }) => ({
        operation: tool.split('__')[1] ?? tool,
        input,
        text: results.get(id)?.text ?? '',
        refused: results.get(id)?.refused === true,
      }));
  }
}

/** Боевая сборка над миром пробы: люди мира спрашивают агента. */
export class ProbeRun {
  private constructor(
    private readonly app: OpenSchoolApp,
    private readonly model: SeenModel,
  ) {}

  static async open({ dbDir, model }: ProbeRunSpec): Promise<ProbeRun> {
    ProbeRun.assertFictional(dbDir);
    await materializeWorld(AGENT_PROBE_WORLD, {
      targetDir: dbDir,
      anchorDate: new Date(),
    });
    const seen = new SeenModel(model);
    const app = new OpenSchoolApp(
      {
        mode: 'test',
        dbDir,
        users: usersSource(dbDir, undefined),
        openPolis: polisSource(undefined),
        communityGroup: TEST_SCHOOL.communityGroup,
        studentGroup: TEST_SCHOOL.studentGroup,
      },
      {
        logger: new WorldLogger(),
        school: {
          mentors: ProbeRun.ids(AGENT_PROBE_WORLD.mentors),
          organizers: ProbeRun.ids(AGENT_PROBE_WORLD.organizers),
        },
        model: seen,
      },
    );
    const { apiApp } = app;
    const bus = { delivered: () => app.settled() };
    const file = (name: string) => join(dbDir, 'peer-review', `${name}.json`);
    // Отзывы агент читает в polis, а он здесь в памяти: круги — из файлов мира
    await new ReviewRounds({ apiApp, bus }).seed(
      { campaigns: file('campaigns'), reviews: file('reviews') },
      Date.now(),
    );
    return new ProbeRun(app, seen);
  }

  /** Вопрос с чистого разговора. */
  async ask(question: ProbeQuestion): Promise<ProbeAnswer> {
    const { apiApp, callers } = this.app;
    const trace = testTrace();
    const caller = expectOk(
      await callers.resolve(this.personId(question.who), trace),
    );
    this.model.forget();
    const started = performance.now();
    const ask = AskUcDef.command({ text: question.text, fresh: true });
    const asked = await apiApp.dispatch(AgentModuleDef, ask, caller, trace);
    const ms = performance.now() - started;
    await this.app.settled();
    const { last, request } = this.model;
    const about = {
      question,
      asker: ProbeRun.person(question.who).name,
      system: request?.system ?? '',
      calls: this.model.calls(),
      ms,
    };
    if (expectOk(asked).outcome === 'failed') {
      const failure = last?.kind === 'failed' ? last.reason : 'срок или предел';
      return { ...about, failure };
    }
    const read = GetAnswerUcDef.command({});
    const { answer } = expectOk(
      await apiApp.dispatch(AgentModuleDef, read, caller, trace),
    );
    return { ...about, ...answer };
  }

  personId(key: string): string {
    return ProbeRun.person(key).uuid ?? deterministicUuid(`person:${key}`);
  }

  private static person(key: string) {
    const found = AGENT_PROBE_WORLD.persons?.find((one) => one.key === key);
    if (found === undefined) throw new Error(`Нет человека «${key}» в мире`);
    return found;
  }

  private static ids(keys: readonly string[] = []): string[] {
    return keys.map((key) => {
      const { uuid } = ProbeRun.person(key);
      return uuid ?? deterministicUuid(`person:${key}`);
    });
  }

  /** Мир пишется поверх каталога: живых данных под ним быть не должно. */
  static assertFictional(dbDir: string): void {
    const target = ProbeRun.real(resolve(dbDir));
    const inside = [tmpdir(), FIXTURES].some((root) => {
      const path = relative(ProbeRun.real(root), target);
      return path !== '' && path !== '..' && !path.startsWith('../');
    });
    if (!inside && target !== ProbeRun.real(FIXTURES)) {
      throw new Error(
        `Проба пишет мир только во временный каталог или data/fixtures, а здесь могут быть живые данные: ${target}`,
      );
    }
  }

  /** Путь без ссылок; того, чего ещё нет, — от ближайшего предка. */
  private static real(path: string): string {
    return existsSync(path)
      ? realpathSync(path)
      : join(ProbeRun.real(dirname(path)), basename(path));
  }
}
