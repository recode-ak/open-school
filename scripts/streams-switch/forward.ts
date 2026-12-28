import {
  type HalfFiles,
  PolisSwitch,
  type StreamRows,
  type SwitchDifference,
  type SwitchDifferenceKind,
} from '@o-scl/be-stream';
import { SwitchFiles } from './files';
import type { PolisLag } from './lag';
import { LyingHalves } from './lying-halves';
import type {
  SwitchDraft,
  SwitchMove,
  SwitchStage,
} from './streams-switch.types';

const KINDS: Record<SwitchDifferenceKind, string> = {
  completed_at: 'момент завершения потока поставлен',
  authors: 'кто запустил и завершил, теперь хранит polis',
  gone_day: 'день ухода в polis вернее школьного',
  came_day: 'день прихода в polis примерный, в школе другой',
  outcome_zone: 'день исхода отличается только поясом',
  came: 'как пришёл, школа не знала, polis знает',
  gone_by: 'кто закончил участие, в polis другой',
  first_outcome: 'момент первого исхода есть только в половине',
};

/** Отличия, у которых важно, у кого и какой день. */
const DAYS: Partial<Record<SwitchDifferenceKind, string>> = {
  came_day: 'пришёл',
  gone_day: 'ушёл',
};

/** Переход: половины из прежних файлов, прочитанные вместе с polis. */
export class SwitchForward implements SwitchMove {
  readonly question = 'Записать половины потоков рядом с прежними файлами?';
  readonly done = 'Переход сделан: можно запускать новую версию.';

  constructor(
    private readonly files: SwitchFiles,
    private readonly halves: PolisSwitch,
    private readonly lag: PolisLag,
    private readonly again: boolean,
  ) {}

  async collect(): Promise<SwitchDraft> {
    const { files } = this;
    const { kind } = await files.stage();
    const before = await this.obstacle(kind);
    const lying = await SwitchFiles.read(files.halves);
    const old = await SwitchFiles.read(files.old);
    const from = [old, lying];
    const refuse = (...problems: readonly string[]) => ({
      lines: [],
      problems,
      from,
    });
    if (before !== undefined) return refuse(before);
    const [streams, students] = old;
    if (streams === undefined || students === undefined) {
      const { streamFile, studentFile } = files.old;
      return refuse(`нет ${streams === undefined ? streamFile : studentFile}`);
    }
    const prior = PolisSwitch.prior(JSON.parse(streams), JSON.parse(students));
    if (prior.problems.length > 0) return refuse(...prior.problems);
    const built = await this.halves.halves(prior.rows);
    const texts = [
      SwitchFiles.text(built.streams),
      SwitchFiles.text(built.students),
    ] as const;
    // До сверки с polis: после работы новой версии он впереди прежних файлов.
    const other = new LyingHalves(files.halves, prior.rows);
    const unlike = other.problems(lying, texts);
    if (unlike.length > 0) return refuse(...unlike);
    if (kind === 'new') {
      const lines = SwitchForward.count(prior.rows);
      return { lines, problems: [], from, files: texts, isDone: true };
    }
    const behind = await this.lag.problems(files.old);
    if (behind.length > 0) {
      return refuse(
        ...behind,
        'школа и polis не сошлись: что дописать и что мешает — scripts/polis-past.ts',
      );
    }
    const { differences, problems } = await files.drafted(texts, (it) =>
      this.halves.compare(prior.rows, it),
    );
    const finished = built.streams.flatMap(({ uuid, completedAt }) =>
      completedAt === undefined
        ? []
        : [
            `  ${uuid} завершён ${new Date(completedAt).toISOString().slice(0, 10)}`,
          ],
    );
    return {
      lines: [
        ...SwitchForward.days(differences),
        ...finished,
        ...SwitchForward.count(prior.rows),
        ...SwitchForward.counted(differences.map((it) => it.kind)),
      ],
      problems,
      from,
      files: texts,
    };
  }

  write(files: readonly [string, string]): Promise<void> {
    return this.files.publish(files);
  }

  async verify(files: readonly [string, string]): Promise<readonly string[]> {
    return SwitchForward.unlike(this.files.halves, files);
  }

  static count({ streams, students }: StreamRows): readonly string[] {
    return [`потоков ${streams.length}, записей студентов ${students.length}`];
  }

  static counted(kinds: readonly SwitchDifferenceKind[]): readonly string[] {
    return Object.entries(KINDS).flatMap(([kind, label]) => {
      const count = kinds.filter((it) => it === kind).length;
      return count === 0 ? [] : [`  ${label}: ${count}`];
    });
  }

  /** Дни, которые в polis другие; свежие по школе — последними. */
  private static days(all: readonly SwitchDifference[]): readonly string[] {
    return all
      .flatMap(({ kind, id, days }) => (days ? [{ kind, id, ...days }] : []))
      .sort((a, b) => a.school.localeCompare(b.school))
      .map(
        ({ kind, id, school, polis }) =>
          `  ${id} ${DAYS[kind] ?? kind}: в школе ${school}, в polis ${polis}`,
      );
  }

  /** Файлы на диске — не то, что собрано. */
  static async unlike(
    paths: HalfFiles,
    files: readonly [string, string],
  ): Promise<readonly string[]> {
    const lying = await SwitchFiles.read(paths);
    return [paths.streamFile, paths.studentFile]
      .filter((_, i) => lying[i] !== files[i])
      .map((path) => `${path} — не то, что собрано`);
  }

  /** Почему сейчас не переходить, кроме самих данных. */
  private async obstacle(
    kind: SwitchStage['kind'],
  ): Promise<string | undefined> {
    if (kind === 'back_unfinished') {
      return 'откат не закончен: сначала повтори back';
    }
    if (kind !== 'new' && !this.again && (await this.files.isSetAside())) {
      return 'рядом половины, отложенные откатом: повторный переход — с --again';
    }
    return undefined;
  }
}
