// Проба: посев мира в живые сервисы — их же операциями и командами.
import { cpSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { U7_SCHOOL_STATIC } from '@o-scl/assembly';
import { DerivedPolisIds, StreamExamples } from '@o-scl/be-stream';
import {
  type AnyModuleDef,
  type AnyUseCaseDef,
  type Caller,
  type InputOf,
  SystemCaller,
  UseCaseDef,
  UserCaller,
} from 'dmg-core';
import {
  ConsoleLogger,
  HttpCommandTransport,
  ModuleApi,
  type ModuleFacades,
  Trace,
} from 'dmg-core/app';
import { FoundPolisUcDef, PolisModuleDef } from 'open-polis/polis';
import { ProjectsModuleDef } from 'open-polis/projects';
import { ReportsModuleDef } from 'open-polis/reports';
import {
  registerWorld,
  seedWorldFixtures,
  type WorldDefinition,
} from '../../../../runners/bot/tests/worlds';

const [MENTOR_ID] = U7_SCHOOL_STATIC.mentors;
export const MENTOR = { uuid: MENTOR_ID, telegram: 2001 };
export const STUDENT = {
  uuid: 'a1000000-0000-4000-8000-000000000002',
  telegram: 2002,
};
export const STREAM = {
  uuid: 'a1000000-0000-4000-8000-000000000010',
  title: 'Проба — поток',
  key: 'proba',
};

const lesson = (n: number) => ({
  key: `lesson-${n}`,
  title: `Урок ${n}`,
  steps: [1, 2].map((s) => ({
    key: `step-${n}-${s}`,
    description: `Шаг ${n}.${s}`,
    content: `Тело ${n}.${s}`,
  })),
});

/** Ментор — тот, кого production знает из кода: списки школы без подмены. */
const WORLD: WorldDefinition = {
  name: 'full-world-probe',
  persons: [
    {
      key: 'mentor',
      uuid: MENTOR.uuid,
      name: 'Ментор',
      telegramId: MENTOR.telegram,
      author: true,
      moderator: true,
    },
    {
      key: 'student',
      uuid: STUDENT.uuid,
      name: 'Аня',
      telegramId: STUDENT.telegram,
    },
  ],
  courses: [
    {
      key: 'course',
      title: 'Курс',
      description: 'Курс пробы',
      authorKey: 'mentor',
      modules: [
        {
          key: 'module',
          title: 'Модуль',
          projects: [
            { key: 'project', title: 'Проект', lessons: [1, 2].map(lesson) },
          ],
        },
      ],
    },
  ],
  streams: [
    {
      key: 'stream',
      uuid: STREAM.uuid,
      title: STREAM.title,
      description: 'Идёт',
      courseKey: 'course',
      moduleKey: 'module',
      mentorKey: 'mentor',
      status: 'active',
      startedAt: 'T-2d',
      enrollmentKey: STREAM.key,
    },
  ],
};

/** Клиент сервиса polis от имени школы, по HTTP. */
export class ProbePolis {
  private readonly logger = new ConsoleLogger();
  private readonly transport: HttpCommandTransport;

  constructor(url: string) {
    const { logger } = this;
    this.transport = new HttpCommandTransport({
      url,
      app: 'open-school',
      logger,
    });
  }

  static readonly SCHOOL = new SystemCaller({
    kind: 'app',
    module: 'probe',
    name: 'world',
  });

  static asPerson(uuid: string): Caller {
    return new UserCaller({ uuid });
  }

  async call<D extends AnyUseCaseDef>(
    def: D,
    input: InputOf<D>,
    caller: Caller = ProbePolis.SCHOOL,
  ) {
    const modules: AnyModuleDef[] = [
      PolisModuleDef,
      ProjectsModuleDef,
      ReportsModuleDef,
    ];
    const module = modules.find((it) =>
      it.useCases.some(({ name }) => name === def.name),
    );
    if (!module) throw new Error(`нет операции ${def.name}`);
    return new ModuleApi(module, this.transport, this.logger).dispatch(
      UseCaseDef.commandOf(def as AnyUseCaseDef, input as never) as never,
      caller,
      Trace.fromRequest({
        requestId: crypto.randomUUID(),
        channel: { name: 'cli' },
      }),
    );
  }

  async must<D extends AnyUseCaseDef>(
    def: D,
    input: InputOf<D>,
    caller?: Caller,
  ) {
    const res = await this.call(def, input, caller);
    if (!res.ok) throw new Error(`${def.name}: ${JSON.stringify(res.error)}`);
    return res.value;
  }
}

export class ProbeSeed {
  private readonly school = U7_SCHOOL_STATIC.polis;
  private readonly base = { basis: 'Посев', leaderId: MENTOR.uuid };

  constructor(private readonly dbDir: string) {}

  /** Каталог бота; `world.json` убран: с ним production не стартует. */
  async files(at: number): Promise<void> {
    registerWorld(WORLD);
    await seedWorldFixtures({
      worldName: 'full-world-probe',
      targetDir: this.dbDir,
      anchorDate: new Date(at),
    });
    rmSync(join(this.dbDir, 'world.json'));
  }

  /** Людей отдаёт сервис: файл уходит к нему, у бота его не остаётся. */
  peopleTo(file: string): void {
    cpSync(join(this.dbDir, 'users/users.json'), file);
    rmSync(join(this.dbDir, 'users/users.json'));
  }

  /**
   * Полис школы — командой `polis` до запуска сервиса: `registerPolis` в договоре
   * для приложений нет. Своего id он не берёт, а бот знает id школы из кода, —
   * поэтому школа стоит внутри полиса мира: `foundPolis` id принимает.
   */
  async schoolPolis(
    call: (operation: string, input: unknown, user: string) => Promise<string>,
  ): Promise<void> {
    const { base } = this;
    const world = await call(
      'polis.registerPolis',
      { ...base, name: 'Тестовый мир' },
      MENTOR.uuid,
    );
    const parentId = /"polisId":\s*"([^"]+)"/.exec(world)?.[1];
    if (!parentId) throw new Error(`registerPolis: ${world}`);
    await call(
      'polis.foundPolis',
      {
        ...base,
        parentId,
        polisId: this.school.id,
        kind: 'company',
        name: U7_SCHOOL_STATIC.name,
        ownerApp: 'open-school',
      },
      MENTOR.uuid,
    );
  }

  /** Поток: свой полис и проект — теми же шагами, что заносит `StreamExamples`. */
  async stream(polis: ProbePolis): Promise<void> {
    const { base } = this;
    await polis.must(
      FoundPolisUcDef,
      {
        ...base,
        parentId: this.school.id,
        polisId: new DerivedPolisIds(this.school.id, STREAM.uuid).polisId,
        kind: 'project',
        name: `${this.school.namePrefix}/${STREAM.title} - 1`,
        ownerApp: 'open-school',
      },
      ProbePolis.asPerson(MENTOR.uuid),
    );
    const at = (name: string) => join(this.dbDir, 'streams', name);
    await new StreamExamples({
      streams: { from: at('streams.json'), halves: at('stream-records.json') },
      students: {
        from: at('students.json'),
        halves: at('student-records.json'),
      },
      schoolPolisId: this.school.id,
      facades: {
        call: (def: AnyUseCaseDef, input: never, caller: Caller) =>
          polis.call(def, input, caller),
      } as unknown as ModuleFacades,
      logger: new ConsoleLogger(),
    }).seeded();
  }
}
