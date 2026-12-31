import { DATA_FILES } from '@o-scl/assembly';
import { WishJsonRepo } from '@o-scl/be-wish';
import {
  FinishAnswerUcDef,
  GetRoundUcDef,
  OpenRoundUcDef,
  SaveAnswerUcDef,
} from '@o-scl/domain/questionnaires/contract';
import { CourseRound } from '@o-scl/domain/wish/contract';
import type { WishState } from '@o-scl/domain/wish/testing';
import { type InputOf, UserCaller } from 'dmg-core';
import { expectOk, type TempDir, testUuid } from 'dmg-core/testing';
import { RoundsMoveRun } from '../rounds-move';
import { memoryIo } from '../script-io.test-kit';
import { LivePolis } from './live-polis.test-kit';
import { OldRecordFiles } from './old-records';
import example from './rounds.example.json';
import {
  EXPORTED_AT,
  person,
  putRecords,
  questionsOf,
  SCHOOL_POLIS,
  sample,
  TEST_COURSE,
} from './rounds-move.test-kit';
import type {
  CallPolis,
  MovedFile,
  MovedRound,
  OldRecords,
} from './rounds-move.types';

const YEAR = 365 * 86_400_000;
export const { rounds } = example as unknown as MovedFile;
/** Слово-метка: наружу оно выходить не должно. */
export const SECRET = 'секретное слово';

type SaidInput = InputOf<typeof SaveAnswerUcDef>['said'];

type Step = {
  readonly answers?: string[];
  /** Подмена операций polis: чего не подменили — настоящее. */
  readonly over?: (real: CallPolis) => CallPolis;
};

/** Каталог школы и настоящий polis: шаги `rounds-move` и люди между ними. */
export class MovedWorld {
  /** Часы скрипта. */
  now = EXPORTED_AT + 1;
  private file = '';

  private constructor(
    private readonly dir: TempDir,
    readonly polis: LivePolis,
  ) {}

  /** Прежние записи перенесены, отметка стоит. */
  static async start(
    dir: TempDir,
    records: OldRecords = sample(),
  ): Promise<MovedWorld> {
    await putRecords(dir.path, records);
    const polisIds = [...rounds.map((it) => it.polisId), SCHOOL_POLIS];
    const polis = await LivePolis.start(dir.file('polis'), [
      ...new Set(polisIds),
    ]);
    const world = new MovedWorld(dir, polis);
    await world.move();
    return world;
  }

  /** Анкета, которую переносят открытой: её начали, но не закончили. */
  static goingOn(): MovedRound {
    const found = rounds.find(({ closed }) => !closed);
    if (!found) throw new Error('в образце нет открытой анкеты');
    return found;
  }

  /** Весь путь вперёд: выгрузка, перенос, сверка, отметка. */
  async move(): Promise<void> {
    this.file = this.dir.file(`rounds-${crypto.randomUUID()}.json`);
    MovedWorld.pass(await this.run(['export', this.file]));
    await this.polis.move(this.file);
    MovedWorld.pass(await this.mark());
  }

  /** Отметка по файлу последнего переноса. */
  mark(answers: string[] = ['да']) {
    return this.run(['mark', this.file, '--polis', this.url], { answers });
  }

  check() {
    return this.run(['check', this.file, '--polis', this.url]);
  }

  /** Прежние записи меняет прежняя версия: через час после отметки. */
  async oldVersion(
    edit: (records: OldRecords, at: number) => OldRecords,
  ): Promise<void> {
    const at = this.now + 3_600_000;
    this.now = at + 1;
    const { records } = await new OldRecordFiles(this.dbDir).read();
    await putRecords(this.dbDir, edit(records, at));
  }

  get url(): string {
    return this.polis.url;
  }

  get dbDir(): string {
    return this.dir.path;
  }

  call: CallPolis = (...args) =>
    RoundsMoveRun.terminalPorts().polis(this.url)(...args);

  async run(args: string[], { answers = [], over }: Step = {}) {
    const { io, out, err, asked } = memoryIo(answers);
    const terminal = RoundsMoveRun.terminalPorts();
    const ports = {
      ...{ io, places: RoundsMoveRun.placesOf(SCHOOL_POLIS) },
      now: () => this.now,
      polis: (url: string) => {
        const real = terminal.polis(url);
        return over ? over(real) : real;
      },
    };
    const code = await RoundsMoveRun.run(args, this.dbDir, ports);
    return { code, out: out.join('\n'), err: err.join('\n'), asked };
  }

  plan() {
    return this.run(['plan', '--polis', this.url]);
  }

  back(more: string[] = [], step: Step = { answers: ['да'] }) {
    return this.run(['back', '--polis', this.url, '--write', ...more], step);
  }

  unmark(answers: string[] = ['да']) {
    return this.run(['unmark', '--polis', this.url], { answers });
  }

  /** Анкета желающего на новой версии; `wish: null` — желание не записалось. */
  async started(
    name: string,
    wish: Partial<WishState> | null = {},
    courseId: Parameters<typeof questionsOf>[0] = TEST_COURSE,
  ) {
    const ids = { roundId: testUuid(`круг:${name}`), askedId: testUuid(name) };
    const about = { courseId, polisId: SCHOOL_POLIS };
    const round = new CourseRound({
      ...{ ...ids, ...about, personId: person(name) },
      questions: questionsOf(courseId),
    });
    expectOk(await this.call(OpenRoundUcDef, round.input()));
    const target = { kind: 'course', courseId } as const;
    const { roundId } = ids;
    if (wish) await this.addWish(name, { roundId, target, ...wish });
    return ids;
  }

  /** Ждущее желание, выраженное год назад. */
  async addWish(name: string, over: Partial<WishState> = {}): Promise<void> {
    const at = Date.now() - YEAR;
    const row = {
      ...{ uuid: testUuid(`желание:${name}`), userId: person(name) },
      target: { kind: 'course', courseId: TEST_COURSE },
      ...{ status: 'pending', createdAt: at, updatedAt: at, version: 1 },
      ...over,
    };
    await this.editWishes((rows) => [...rows, row as WishState]);
  }

  async editWishes(edit: (rows: WishState[]) => object[]): Promise<void> {
    const file = Bun.file(this.dir.file(DATA_FILES.wish));
    const rows = (await file.exists()) ? await file.json() : [];
    await Bun.write(file, JSON.stringify(edit(rows)));
  }

  rawWishes(): Promise<string> {
    return Bun.file(this.dir.file(DATA_FILES.wish)).text();
  }

  /** Чем стали желания человека, по порядку записи. */
  async wishes(name: string): Promise<readonly string[]> {
    const repo = new WishJsonRepo(this.dir.file(DATA_FILES.wish));
    const mine = await repo.findByUser(person(name));
    return mine.map((wish) => wish.view().status);
  }

  async say(
    personId: string,
    askedId: string,
    said: Record<string, SaidInput>,
  ) {
    const by = MovedWorld.by(personId);
    for (const [question, each] of Object.entries(said)) {
      const input = { askedId, part: 'answers', question, said: each };
      expectOk(await this.call(SaveAnswerUcDef, input, by));
    }
  }

  /** Все ответы новой анкеты, без «Готово». */
  begin(name: string, askedId: string): Promise<void> {
    return this.say(person(name), askedId, {
      experience_level: { options: ['novice'] },
      goal_text: { words: SECRET },
      study_format: { options: ['evening'] },
    });
  }

  async finish(name: string, askedId: string): Promise<void> {
    await this.begin(name, askedId);
    const by = MovedWorld.by(person(name));
    expectOk(await this.call(FinishAnswerUcDef, { askedId }, by));
  }

  async isClosed(roundId: string): Promise<boolean> {
    const round = expectOk(await this.call(GetRoundUcDef, { roundId }));
    return round.closed !== undefined;
  }

  private static by(personId: string) {
    return new UserCaller({ type: 'user', uuid: personId } as never);
  }

  private static pass({ code, err }: { code: number; err: string }): void {
    if (code !== 0) throw new Error(err);
  }
}
