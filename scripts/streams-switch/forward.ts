import {
  type HalfFiles,
  PolisSwitch,
  type StreamRows,
  type SwitchDifferenceKind,
} from '@o-scl/be-stream';
import { SwitchFiles } from './files';
import type { PolisLag } from './lag';
import type { SwitchDraft, SwitchMove } from './streams-switch.types';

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
    const before = await this.obstacle();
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
    const behind = await this.lag.problems(files.old);
    if (behind.length > 0) {
      return refuse(
        ...behind,
        'школа и polis не сошлись: что дописать и что мешает — scripts/polis-past.ts',
      );
    }
    const built = await this.halves.halves(prior.rows);
    const texts = [
      SwitchFiles.text(built.streams),
      SwitchFiles.text(built.students),
    ] as const;
    const { differences, problems } = await files.drafted(texts, (it) =>
      this.halves.compare(prior.rows, it),
    );
    const other = this.other(lying, texts);
    const finished = built.streams.flatMap(({ uuid, completedAt }) =>
      completedAt === undefined
        ? []
        : [
            `  ${uuid} завершён ${new Date(completedAt).toISOString().slice(0, 10)}`,
          ],
    );
    return {
      lines: [
        ...SwitchForward.count(prior.rows),
        ...SwitchForward.counted(differences.map(({ kind }) => kind)),
        ...finished,
      ],
      problems: [...problems, ...(other === undefined ? [] : [other])],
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
  private async obstacle(): Promise<string | undefined> {
    const stage = await this.files.stage();
    if (stage.kind === 'new') return 'новые файлы уже есть: переход сделан';
    if (stage.kind === 'back_unfinished') {
      return 'откат не закончен: сначала повтори back';
    }
    if (!this.again && (await this.files.isSetAside())) {
      return 'рядом половины, отложенные откатом: повторный переход — с --again';
    }
    return undefined;
  }

  /** Оборванный переход оставил один файл: дописать можно, если он тот же. */
  private other(
    lying: readonly (string | undefined)[],
    texts: readonly [string, string],
  ): string | undefined {
    const { streamFile, studentFile } = this.files.halves;
    const path = [streamFile, studentFile].find(
      (_, i) => lying[i] !== undefined && lying[i] !== texts[i],
    );
    return path && `${path} уже лежит, и он другой: убери его и повтори`;
  }
}
