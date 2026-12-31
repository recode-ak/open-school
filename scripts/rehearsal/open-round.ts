#!/usr/bin/env bun
/**
 * open-round — открывает на копии один новый круг анкеты, как если бы человек
 * нажал «Хочу»: операцией школы от его имени. Появляются и круг, и дело в
 * polis, и желание в копии. На нём проверяют возврат: за время репетиции люди
 * сами ничего не откроют.
 *
 * Использование:
 *   bun run scripts/rehearsal/open-round.ts <копия data> --polis http://127.0.0.1:<порт>
 *
 * ⚠️ Портит данные: только копия школы с отметкой о переносе в этот самый
 * пробный polis, иначе отказ до первой записи. Бот на копии в это время
 * остановлен. Печатает номер круга — ни слов, ни людей. Повтор второго круга не
 * открывает. Порядок — `rehearsal.md` работы `2026-12-30-ankety`.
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
  CreateCourseWishUcDef,
  findCoursePool,
  WishErrors,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import { Trace } from 'dmg-core/app';
import { warnOnlyLogger } from '../_course-client';
import { PolisRounds } from '../rounds-move/polis-rounds';
import type { ListedRound } from '../rounds-move/rounds-move.types';
import type { TrialPlace, TrialPorts } from './rehearsal.types';
import { SchoolBot } from './school-bot';
import { TrialStep } from './trial-step';

const USAGE = `Открыть один новый круг: bun run scripts/rehearsal/open-round.ts <копия data> --polis http://127.0.0.1:<порт>
polis — только пробный, не живой`;

type Known = { readonly user: { readonly uuid: string } };
type Wish = { readonly userId: string };
type Course = { readonly uuid: string };

/** Кто и на какой курс: у человека ни желаний, ни открытых кругов. */
type Pick = { readonly personId: string; readonly courseId: string };

/** Круги polis: полис школы — где лежат перенесённые анкеты; новый — открытый. */
type Seen = {
  readonly schoolPolisId?: string | undefined;
  readonly fresh?: ListedRound | undefined;
};

/** «Хочу» одного человека из копии: новый круг анкеты. */
export class WishRoundStep {
  private readonly rounds: PolisRounds;

  private constructor(
    private readonly place: TrialPlace,
    private readonly io: TrialPorts['io'],
  ) {
    this.rounds = new PolisRounds(place.call);
  }

  /** Код выхода. */
  static run(args: readonly string[], ports: TrialPorts): Promise<number> {
    return new TrialStep(USAGE, 'Не открыто ничего', ports).run(args, (place) =>
      new WishRoundStep(place, ports.io).openRound(),
    );
  }

  private async openRound(): Promise<number> {
    const { fresh, schoolPolisId } = await this.seen();
    if (fresh) {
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
      for (const pick of await this.picks()) {
        if (!(await this.wants(app, pick))) continue;
        const { fresh: opened } = await this.seen();
        if (!opened) throw new Error('желание записано, а круга в polis нет');
        this.io.log(`Открыт новый круг: ${opened.roundId}`);
        return 0;
      }
    } finally {
      await app.unsubscribe();
    }
    this.io.error(
      'Открыть новый круг некому: у всех людей копии есть желание или открытый круг, либо курс с анкетой не открыт',
    );
    return 1;
  }

  private async seen(): Promise<Seen> {
    let schoolPolisId: string | undefined;
    for (const listed of await this.rounds.all()) {
      const round = await this.rounds.round(listed.roundId);
      if (!round) continue;
      if (!round.imported && !round.closed) return { fresh: listed };
      // Круг со streamId — окно отзывов: оно в полисе потока
      if (!round.refs?.streamId) schoolPolisId ??= round.polisId;
    }
    return { schoolPolisId };
  }

  /** `false` — школа отказала этому человеку или на этот курс: взять другого. */
  private async wants(app: OpenSchoolApp, pick: Pick): Promise<boolean> {
    const trace = Trace.fromRequest({
      requestId: crypto.randomUUID(),
      channel: { name: 'cli' },
    });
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
