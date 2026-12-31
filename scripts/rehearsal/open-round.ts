#!/usr/bin/env bun
/**
 * open-round — открывает на копии один новый круг анкеты, как если бы человек
 * нажал «Хочу»: операцией школы от его имени. Появляются и круг, и дело в
 * polis, и желание в копии. На нём проверяют возврат: за время репетиции люди
 * сами ничего не откроют. С `--finish` круг ещё и заполняют до «Готово»: так
 * проверяют возврат, когда ответ уже есть.
 *
 * Использование:
 *   bun run scripts/rehearsal/open-round.ts <копия data> --polis http://127.0.0.1:<порт> [--finish]
 *
 * ⚠️ Портит данные: только копия школы с отметкой о переносе в этот самый
 * пробный polis, иначе отказ до первой записи. Бот на копии в это время
 * остановлен. Печатает номер круга — ни слов, ни людей. Повтор второго круга не
 * открывает; с `--finish` дозаполняет тот, что открыт. Порядок — `rehearsal.md` работы `2026-12-30-ankety`.
 */
import { join } from 'node:path';
import {
  DATA_FILES,
  OpenSchoolApp,
  polisSource,
  TEST_SCHOOL,
  USERS_COPY_FILE,
  usersSource,
} from '@o-scl/assembly';
import {
  CourseRoundDqs,
  CreateCourseWishUcDef,
  findCoursePool,
  WishErrors,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import { warnOnlyLogger } from '../_course-client';
import { PolisRounds } from '../rounds-move/polis-rounds';
import type { ListedRound } from '../rounds-move/rounds-move.types';
import type { TrialPlace, TrialPorts } from './rehearsal.types';
import { SchoolBot } from './school-bot';
import { TrialFill } from './trial-fill';
import { TrialStep } from './trial-step';

const USAGE = `Открыть один новый круг: bun run scripts/rehearsal/open-round.ts <копия data> --polis http://127.0.0.1:<порт> [--finish]
--finish — и заполнить его до «Готово»
polis — только пробный, не живой`;

const FINISH = '--finish';

type Known = { readonly user: { readonly uuid: string } };
type Wish = { readonly userId: string };
type Course = { readonly uuid: string };

/** Кто и на какой курс: у человека ни желаний, ни открытых кругов. */
type Pick = { readonly personId: string; readonly courseId: string };

/**
 * Круги polis: полис школы — где лежат анкеты; новый — открытый, а с ключом —
 * ещё и заполненный.
 */
type Seen = {
  readonly schoolPolisId?: string | undefined;
  readonly fresh?: ListedRound | undefined;
  readonly filled?: ListedRound | undefined;
};

/** «Хочу» одного человека из копии: новый круг анкеты. */
export class WishRoundStep {
  private readonly rounds: PolisRounds;

  private constructor(
    private readonly place: TrialPlace,
    private readonly io: TrialPorts['io'],
    private readonly isFinish: boolean,
  ) {
    this.rounds = new PolisRounds(place.call);
  }

  /** Код выхода. */
  static run(args: readonly string[], ports: TrialPorts): Promise<number> {
    const isFinish = args.at(-1) === FINISH;
    return new TrialStep(USAGE, 'Не открыто ничего', ports).run(
      isFinish ? args.slice(0, -1) : args,
      (place) => new WishRoundStep(place, ports.io, isFinish).act(),
    );
  }

  private async act(): Promise<number> {
    const { fresh, filled, schoolPolisId } = await this.seen();
    if (filled) {
      this.io.log(`Новый круг уже заполнен: ${filled.roundId}`);
      return 0;
    }
    if (fresh && !this.isFinish) {
      this.io.log(`Новый круг уже есть: ${fresh.roundId}`);
      return 0;
    }
    if (schoolPolisId === undefined) {
      this.io.error('Перенесённых анкет в polis нет: полис школы не узнать');
      return 1;
    }
    await SchoolBot.checkNoUsers();
    const app = this.school(schoolPolisId);
    try {
      const round = fresh ?? (await this.open(app));
      if (!round) return 1;
      if (this.isFinish) await this.fill(app, round);
      return 0;
    } finally {
      await app.unsubscribe();
    }
  }

  private async open(app: OpenSchoolApp): Promise<ListedRound | undefined> {
    for (const pick of await this.picks()) {
      if (!(await this.wants(app, pick))) continue;
      const { fresh } = await this.seen();
      if (!fresh) throw new Error('желание записано, а круга в polis нет');
      this.io.log(`Открыт новый круг: ${fresh.roundId}`);
      return fresh;
    }
    this.io.error(
      'Открыть новый круг некому: у всех людей копии есть желание или открытый круг, либо курс с анкетой не открыт',
    );
    return undefined;
  }

  /** Кого спросили, у открытого круга знает только ход. */
  private async fill(
    app: OpenSchoolApp,
    { roundId }: ListedRound,
  ): Promise<void> {
    const going = await this.rounds.progress();
    const asked = going.find((round) => round.roundId === roundId)?.asked[0];
    if (!asked) throw new Error('кого спросили в новом круге, polis не назвал');
    await new TrialFill(app, asked).run();
    this.io.log(`Новый круг заполнен: ${roundId}`);
  }

  private async seen(): Promise<Seen> {
    let schoolPolisId: string | undefined;
    let filled: ListedRound | undefined;
    for (const listed of await this.rounds.all()) {
      const round = await this.rounds.round(listed.roundId);
      if (!round) continue;
      const course = new CourseRoundDqs(round);
      // Заполняют только анкету: в окне отзывов ответили бы за людей друг о друге
      if (!round.imported && (!this.isFinish || course.isCourseWish())) {
        if (!round.closed) {
          return { fresh: listed, schoolPolisId: round.polisId };
        }
        if (this.isFinish && course.end() === 'finished') filled ??= listed;
      }
      // Круг со streamId — окно отзывов: оно в полисе потока
      if (!round.refs?.streamId) schoolPolisId ??= round.polisId;
    }
    return { schoolPolisId, filled };
  }

  /** `false` — школа отказала этому человеку или на этот курс: взять другого. */
  private async wants(app: OpenSchoolApp, pick: Pick): Promise<boolean> {
    const trace = TrialStep.trace();
    const caller = await app.callers.resolve(pick.personId, trace);
    if (!caller.ok || caller.value.kind !== 'user') return false;
    const { courseId } = pick;
    const res = await app.apiApp.dispatch(
      WishModuleDef,
      CreateCourseWishUcDef.command({ courseId }),
      caller.value,
      trace,
    );
    if (res.ok) return true;
    const { code } = res.error;
    const mine: readonly string[] = [
      WishErrors.COURSE_NOT_FOUND.code,
      WishErrors.ALREADY_EXISTS.code,
    ];
    if (mine.includes(code)) return false;
    throw new Error(`школа, ${CreateCourseWishUcDef.name}: ${code}`);
  }

  private async picks(): Promise<readonly Pick[]> {
    const wishes = await this.rows<Wish>(DATA_FILES.wish);
    const going = await this.rounds.progress();
    const busy = new Set([
      ...wishes.map(({ userId }) => userId),
      ...going.flatMap(({ asked }) => asked.map(({ personId }) => personId)),
    ]);
    const courses = (await this.rows<Course>(DATA_FILES.course)).filter(
      ({ uuid }) => findCoursePool(uuid) !== undefined,
    );
    const people = await this.rows<Known>(USERS_COPY_FILE);
    return people
      .filter(({ user }) => !busy.has(user.uuid))
      .flatMap(({ user }) =>
        courses.map(({ uuid }) => ({ personId: user.uuid, courseId: uuid })),
      );
  }

  private async rows<T>(name: string): Promise<readonly T[]> {
    const file = Bun.file(join(this.place.path, name));
    return (await file.exists()) ? file.json() : [];
  }

  /** Школа над копией, без бота и заданий: люди — из копии, как у бота. */
  private school(schoolPolisId: string): OpenSchoolApp {
    const { path, polisUrl } = this.place;
    const copy = join(path, USERS_COPY_FILE);
    return new OpenSchoolApp(
      {
        ...{ mode: 'development', dbDir: path },
        users: usersSource(path, SchoolBot.USERS_URL, copy),
        openPolis: polisSource(polisUrl),
        communityGroup: TEST_SCHOOL.communityGroup,
        studentGroup: TEST_SCHOOL.studentGroup,
      },
      {
        // Сервис людей молчит нарочно: предупреждать о нём незачем
        logger: { ...warnOnlyLogger, warn: () => {} },
        school: { polis: { ...TEST_SCHOOL.polis, id: schoolPolisId } },
      },
    );
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  process.exit(await WishRoundStep.run(args, TrialStep.terminalPorts()));
}
