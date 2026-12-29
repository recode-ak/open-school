import { PolisSwitch } from '@o-scl/be-stream';
import type { Timestamp } from 'dmg-core';
import { SwitchFiles } from './files';
import { SwitchForward } from './forward';
import { FreshOld } from './fresh-old';
import type { PolisLag } from './lag';
import type {
  SwitchDraft,
  SwitchMove,
  SwitchStage,
} from './streams-switch.types';

/** Ссылки на учёбу в polis; тот же признак — `study_lies` в `deploy.sh`. */
const STUDY_LINKS = /"(goals|lesson)"\s*:/;

/**
 * Откат на `v0.35.0`: прежние файлы из половин и polis. Что в них было и сами
 * половины остаются рядом с одной меткой. Половины откладываются последними:
 * пока они на месте, оборванный откат собирает всё заново. Учёба уже в polis —
 * отказ: `v0.35.0` её ссылок не знает, а без половины не откажет и `deploy.sh`.
 */
export class SwitchBack implements SwitchMove {
  readonly question = 'Заменить прежние файлы потоков собранными?';
  readonly done = 'Откат сделан: можно запускать v0.35.0.';

  constructor(
    private readonly files: SwitchFiles,
    private readonly halves: PolisSwitch,
    private readonly lag: PolisLag,
    private readonly now: () => Timestamp,
  ) {}

  async collect(): Promise<SwitchDraft> {
    const { files } = this;
    const stage = await files.stage();
    const old = await SwitchFiles.read(files.old);
    const halves = await SwitchFiles.read(files.halves);
    const from = [old, halves];
    const refuse = (...problems: readonly string[]) => ({
      lines: [],
      problems,
      from,
    });
    if (STUDY_LINKS.test(halves[1] ?? '')) {
      return refuse(
        `${files.halves.studentFile}: лежат ссылки на учёбу в polis, v0.35.0 их не знает`,
        'назад нельзя, чинить вперёд: docs/guides/testing/release-check.md, «Откат прежних выпусков»',
      );
    }
    const [streams, students] = old;
    if (stage.kind === 'back_unfinished') {
      if (streams === undefined || students === undefined) {
        return refuse('прежних файлов нет, а половина уже отложена');
      }
      const lines = ['прежние файлы собраны, осталось отложить половину'];
      return { lines, problems: [], from, files: [streams, students] };
    }
    if (stage.kind !== 'new') return refuse(SwitchBack.early(stage));
    const prior = PolisSwitch.prior(
      JSON.parse(streams ?? '[]'),
      JSON.parse(students ?? '[]'),
    );
    if (prior.problems.length > 0) return refuse(...prior.problems);
    const late = new FreshOld(files.old, prior.rows).problems(halves);
    if (late.length > 0) return refuse(...late);
    const { rows, problems } = await this.halves.back(files.halves, prior.rows);
    if (problems.length > 0) return refuse(...problems);
    const texts = [
      SwitchFiles.text(rows.streams),
      SwitchFiles.text(rows.students),
    ] as const;
    return {
      lines: SwitchForward.count(rows),
      problems: await files.drafted(texts, (it) => this.lag.problems(it)),
      from,
      files: texts,
    };
  }

  async write(files: readonly [string, string]): Promise<void> {
    const stage = await this.files.stage();
    if (stage.kind === 'back_unfinished') {
      return this.files.setHalvesAside(stage.stamp);
    }
    const stamp = new Date(this.now()).toISOString().replace(/[:.]/g, '-');
    await this.files.replace(files, stamp);
    await this.files.setHalvesAside(stamp);
  }

  async verify(files: readonly [string, string]): Promise<readonly string[]> {
    const { kind } = await this.files.stage();
    return [
      ...(await SwitchForward.unlike(this.files.old, files)),
      ...(kind === 'old' ? [] : ['половины остались на месте']),
    ];
  }

  private static early({ kind }: SwitchStage): string {
    return kind === 'old'
      ? 'новых файлов нет: откатывать нечего'
      : 'переход не закончен: повтори его либо убери половину — data.md, «До шага 7»';
  }
}
